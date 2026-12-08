// Marcações de pet sitting (UC2.2, UC2.4 FA01 cancelamento, UC3.2 estado)
import { Router } from "express";
import { config } from "../config.js";
import { db } from "../lib/supabase.js";
import { badRequest, check, conflict, forbidden, notFound, requireFields } from "../lib/errors.js";
import { dentroDoHorario, escolherFuncionario, intervalo, ocupaAgenda, sobrepoe, sugerirAlternativas } from "../lib/agenda.js";
import { carregarAgenda, horario, SELECT_MARCACAO } from "../lib/marcacoes.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

function validarPedido(dataHora, duracao) {
  const inicio = new Date(dataHora);
  if (Number.isNaN(inicio.getTime())) throw badRequest("data_hora inválida (usar ISO 8601, ex: 2026-12-20T10:00:00Z).");
  if (inicio <= new Date()) throw badRequest("A data da marcação tem de ser no futuro.");
  if (!(duracao > 0 && duracao <= 12)) throw badRequest("duracao_horas tem de estar entre 0.5 e 12.");
  if (!dentroDoHorario(inicio, duracao, horario())) {
    throw badRequest(`Fora do horário de serviço (${config.bookings.openHour}h-${config.bookings.closeHour}h).`);
  }
  return inicio;
}

/**
 * GET /api/bookings/availability?data_hora=ISO&duracao_horas=1
 * Diz se há funcionário livre e sugere alternativas caso não haja.
 */
router.get("/availability", async (req, res) => {
  requireFields(req.query, ["data_hora"]);
  const duracao = Number(req.query.duracao_horas || 1);
  const inicio = validarPedido(req.query.data_hora, duracao);
  const { funcionarios, marcacoes } = await carregarAgenda(inicio);
  const livre = escolherFuncionario(funcionarios, marcacoes, inicio, duracao);
  res.json({
    disponivel: Boolean(livre),
    alternativas: livre ? [] : sugerirAlternativas(funcionarios, marcacoes, inicio, duracao, horario()),
  });
});

/**
 * POST /api/bookings   (cliente)
 * body: { servico_id, data_hora, duracao_horas?, morada_servico, animal_id? }
 * Aloca um funcionário livre e reserva a vaga durante BOOKING_HOLD_MINUTES até ser paga no checkout.
 */
router.post("/", requireRole("cliente"), async (req, res) => {
  const b = req.body ?? {};
  requireFields(b, ["servico_id", "data_hora", "morada_servico"]);
  const duracao = Number(b.duracao_horas || 1);
  const inicio = validarPedido(b.data_hora, duracao);

  const servico = check(
    await db.from("Servico").select("servico_id, descricao, preco_hora").eq("servico_id", b.servico_id).eq("ativo", true).maybeSingle(),
    "Servico"
  );
  if (!servico) throw notFound("Serviço não encontrado.");

  // UC2.2: o animal tem de ser do cliente e não pode ter outra marcação ativa à mesma hora (FA01)
  let animalId = null;
  if (b.animal_id) {
    const animal = check(
      await db.from("Animal").select("animal_id, cliente_id, ativo").eq("animal_id", b.animal_id).maybeSingle(),
      "Animal"
    );
    if (!animal || animal.cliente_id !== req.user.cliente_id || !animal.ativo) throw notFound("Animal não encontrado.");
    const pedido = { inicio: inicio.getTime(), fim: inicio.getTime() + duracao * 3600000 };
    const doAnimal = check(
      await db.from("Marcacao").select("marcacao_id, data_hora, duracao_horas, estado, expira_em").eq("animal_id", animal.animal_id),
      "Marcacao"
    );
    const duplicada = doAnimal.find((m) => ocupaAgenda(m) && sobrepoe(intervalo(m), pedido));
    if (duplicada) throw conflict("Este animal já tem uma marcação ativa nesse horário.", { marcacao_em_conflito: duplicada.marcacao_id });
    animalId = animal.animal_id;
  }

  const { funcionarios, marcacoes } = await carregarAgenda(inicio);
  const codFunc = escolherFuncionario(funcionarios, marcacoes, inicio, duracao);
  if (!codFunc) {
    throw conflict("Não há pet sitters disponíveis nesse horário.", {
      alternativas: sugerirAlternativas(funcionarios, marcacoes, inicio, duracao, horario()),
    });
  }

  const expiraEm = new Date(Date.now() + config.bookings.holdMinutes * 60000);
  const marcacao = check(
    await db
      .from("Marcacao")
      .insert({
        cliente_id: req.user.cliente_id,
        animal_id: animalId,
        cod_func: codFunc,
        servico_id: servico.servico_id,
        data_hora: inicio.toISOString(),
        duracao_horas: duracao,
        morada_servico: b.morada_servico,
        estado: "pendente_pagamento",
        expira_em: expiraEm.toISOString(),
      })
      .select(SELECT_MARCACAO)
      .single(),
    "Marcacao"
  );

  res.status(201).json({
    ...marcacao,
    preco_total: Number((servico.preco_hora * duracao).toFixed(2)),
    mensagem: `Vaga reservada. Conclui o pagamento até ${expiraEm.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon" })}.`,
  });
});

/** GET /api/bookings/:id  (dono, funcionário atribuído ou gestor) */
router.get("/:id", async (req, res) => {
  const m = check(await db.from("Marcacao").select(SELECT_MARCACAO).eq("marcacao_id", req.params.id).maybeSingle(), "Marcacao");
  if (!m) throw notFound("Marcação não encontrada.");
  const u = req.user;
  const pode =
    (u.role === "cliente" && m.Cliente?.cliente_id === u.cliente_id) ||
    (u.role === "funcionario" && m.cod_func === u.cod_func) ||
    ["gestor", "admin"].includes(u.role);
  if (!pode) throw forbidden();
  res.json(m);
});

/**
 * PATCH /api/bookings/:id/cancel  (cliente) - até BOOKING_CANCEL_MIN_HOURS antes.
 * Nota: se já estava paga, o reembolso/nota de crédito no Moloni é tratado manualmente.
 */
router.patch("/:id/cancel", requireRole("cliente"), async (req, res) => {
  const m = check(
    await db.from("Marcacao").select("marcacao_id, cliente_id, data_hora, estado").eq("marcacao_id", req.params.id).maybeSingle(),
    "Marcacao"
  );
  if (!m || m.cliente_id !== req.user.cliente_id) throw notFound("Marcação não encontrada.");
  if (!["pendente_pagamento", "confirmada"].includes(m.estado)) {
    throw conflict(`Não é possível cancelar uma marcação no estado "${m.estado}".`);
  }
  const horasAte = (new Date(m.data_hora) - Date.now()) / 3600000;
  if (horasAte < config.bookings.cancelMinHours) {
    throw conflict(`Só é possível cancelar até ${config.bookings.cancelMinHours}h antes do serviço.`);
  }
  const atualizada = check(
    await db.from("Marcacao").update({ estado: "cancelada" }).eq("marcacao_id", m.marcacao_id).select(SELECT_MARCACAO).single(),
    "Marcacao"
  );
  res.json({ ...atualizada, reembolso_necessario: m.estado === "confirmada" });
});

/**
 * PATCH /api/bookings/:id/status  (funcionário atribuído / gestor)  body: { estado }
 * Transições: confirmada -> em_curso -> concluida (ou confirmada -> concluida).
 */
const TRANSICOES = { confirmada: ["em_curso", "concluida"], em_curso: ["concluida"] };

router.patch("/:id/status", requireRole("funcionario"), async (req, res) => {
  requireFields(req.body, ["estado"]);
  const novo = String(req.body.estado).toLowerCase();
  const m = check(
    await db.from("Marcacao").select("marcacao_id, cod_func, estado").eq("marcacao_id", req.params.id).maybeSingle(),
    "Marcacao"
  );
  if (!m) throw notFound("Marcação não encontrada.");
  if (req.user.role === "funcionario" && m.cod_func !== req.user.cod_func) throw forbidden("Esta marcação não te está atribuída.");
  if (!TRANSICOES[m.estado]?.includes(novo)) {
    throw conflict(`Transição inválida: ${m.estado} -> ${novo}.`, { permitidas: TRANSICOES[m.estado] ?? [] });
  }
  res.json(
    check(await db.from("Marcacao").update({ estado: novo }).eq("marcacao_id", m.marcacao_id).select(SELECT_MARCACAO).single(), "Marcacao")
  );
});

export default router;
