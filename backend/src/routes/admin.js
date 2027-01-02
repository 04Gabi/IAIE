// Administração e sincronização ERP (UC5.1, UC5.2, UC5.3) + gestão de contas da equipa
import { Router } from "express";
import { db } from "../lib/supabase.js";
import { badRequest, check, conflict, notFound, requireFields } from "../lib/errors.js";
import { chamarWebhook } from "../lib/n8n.js";
import { guardarServicoMoloni } from "../lib/moloni.js";
import { emitirFaturaMoloni } from "../lib/faturacao.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

/* ---------------------------- UC5.1 Catálogo SAP -> Moloni -> Supabase ---------------------------- */

/** POST /api/admin/sync-catalog -> dispara o WF2 no n8n (corre em segundo plano) */
router.post("/sync-catalog", async (_req, res) => {
  const r = await chamarWebhook("sincronizar-catalogo", null, { method: "GET" });
  res.status(202).json({ mensagem: "Sincronização SAP → Moloni → Supabase iniciada no n8n.", n8n: r });
});

/* ---------------------------- UC5.2 Serviços ---------------------------- */

router.get("/services", async (_req, res) => {
  res.json(check(await db.from("Servico").select("*").order("descricao"), "Servico"));
});

// Grava no Supabase e sincroniza como artigo faturável no Moloni.
async function sincronizarServico(servico) {
  try {
    const moloniId = await guardarServicoMoloni(servico);
    if (moloniId !== servico.moloni_product_id) {
      servico = check(await db.from("Servico").update({ moloni_product_id: moloniId }).eq("servico_id", servico.servico_id).select().single(), "Servico");
    }
    return { servico, aviso: null };
  } catch (e) {
    return { servico, aviso: `Guardado na Tutti Pet, mas o Moloni falhou: ${e.message}` };
  }
}

function camposServico(body) {
  const campos = {};
  if (body.descricao !== undefined) campos.descricao = String(body.descricao).trim();
  if (body.preco_hora !== undefined) {
    const preco = Number(body.preco_hora);
    if (!(preco > 0)) throw badRequest("preco_hora tem de ser positivo (sem IVA).");
    campos.preco_hora = preco;
  }
  if (body.categoria_animal !== undefined) campos.categoria_animal = body.categoria_animal;
  if (body.ativo !== undefined) campos.ativo = Boolean(body.ativo);
  return campos;
}

/** POST /api/admin/services  body: { descricao, preco_hora, categoria_animal? } */
router.post("/services", async (req, res) => {
  requireFields(req.body, ["descricao", "preco_hora"]);
  const criado = check(await db.from("Servico").insert(camposServico(req.body)).select().single(), "Servico");
  res.status(201).json(await sincronizarServico(criado));
});

/** PUT /api/admin/services/:id */
router.put("/services/:id", async (req, res) => {
  const atualizado = check(
    await db.from("Servico").update(camposServico(req.body ?? {})).eq("servico_id", req.params.id).select().maybeSingle(),
    "Servico"
  );
  if (!atualizado) throw notFound("Serviço não encontrado.");
  res.json(await sincronizarServico(atualizado));
});

/** DELETE /api/admin/services/:id -> desativa; bloqueado se houver marcações ativas */
router.delete("/services/:id", async (req, res) => {
  const ativas = check(
    await db
      .from("Marcacao")
      .select("marcacao_id", { count: "exact" })
      .eq("servico_id", req.params.id)
      .in("estado", ["pendente_pagamento", "confirmada", "em_curso"]),
    "Marcacao"
  );
  if (ativas.length) throw conflict(`Não é possível remover: existem ${ativas.length} marcação(ões) ativas deste serviço.`);
  const s = check(await db.from("Servico").update({ ativo: false }).eq("servico_id", req.params.id).select().maybeSingle(), "Servico");
  if (!s) throw notFound("Serviço não encontrado.");
  res.json({ mensagem: "Serviço desativado.", servico: s });
});

/* ---------------------------- Contas da equipa ---------------------------- */

/**
 * POST /api/admin/users
 * body: { email, password, role: funcionario|gestor|admin, funcionario?: { nome, especialidade, contacto } }
 */
router.post("/users", async (req, res) => {
  requireFields(req.body, ["email", "password", "role"]);
  const { email, password, role, funcionario } = req.body;
  if (!["funcionario", "gestor", "admin"].includes(role)) throw badRequest("role tem de ser funcionario, gestor ou admin.");

  const { data, error } = await db.auth.admin.createUser({ email: String(email).toLowerCase(), password, email_confirm: true });
  if (error) throw conflict(error.message);

  try {
    let codFunc = null;
    if (funcionario?.nome) {
      const f = check(await db.from("Funcionario").insert(funcionario).select("cod_func").single(), "Funcionario");
      codFunc = f.cod_func;
    }
    check(await db.from("Perfil").insert({ user_id: data.user.id, role, cod_func: codFunc }), "Perfil");
    res.status(201).json({ user_id: data.user.id, email: data.user.email, role, cod_func: codFunc });
  } catch (e) {
    await db.auth.admin.deleteUser(data.user.id);
    throw e;
  }
});

/* ---------------------------- UC5.3 Logs e reprocessamento ---------------------------- */

/** GET /api/admin/logs?estado=erro&sistema=n8n&limit=50 */
router.get("/logs", async (req, res) => {
  let q = db.from("Log_Integracao").select("*").order("criado_em", { ascending: false }).limit(Math.min(Number(req.query.limit) || 50, 200));
  if (req.query.estado) q = q.eq("estado", req.query.estado);
  if (req.query.sistema) q = q.eq("sistema", req.query.sistema);
  res.json(check(await q, "Log_Integracao"));
});

/** POST /api/admin/retry/:log_id -> repete a operação que falhou */
router.post("/retry/:log_id", async (req, res) => {
  const log = check(await db.from("Log_Integracao").select("*").eq("log_id", req.params.log_id).maybeSingle(), "Log_Integracao");
  if (!log) throw notFound("Log não encontrado.");
  if (log.estado !== "erro") throw conflict("Só se reprocessam operações com erro.");

  let resultado;
  if (log.operacao === "emitir-fatura") {
    resultado = await emitirFaturaMoloni(log.payload.fatura_id, { retomar: true });
  } else if (log.sistema === "n8n") {
    resultado = await chamarWebhook(log.operacao, log.payload);
  } else {
    throw badRequest(`Reprocessamento automático não suportado para ${log.sistema}/${log.operacao}.`);
  }

  await db.from("Log_Integracao").update({ estado: "reprocessado", tentativas: log.tentativas + 1 }).eq("log_id", log.log_id);
  res.json({ mensagem: "Operação reprocessada com sucesso.", resultado });
});

/** GET /api/admin/faturas-pendentes -> faturas pagas sem Fatura-Recibo no Moloni */
router.get("/faturas-pendentes", async (_req, res) => {
  res.json(
    check(
      await db.from("Fatura").select("*, Cliente ( nome, email )").eq("estado_pagamento", "pago").neq("estado_faturacao", "emitida"),
      "Fatura"
    )
  );
});

/** POST /api/admin/faturas/:id/emitir -> volta a pedir a Fatura-Recibo ao Moloni */
router.post("/faturas/:id/emitir", async (req, res) => {
  res.json(await emitirFaturaMoloni(req.params.id, { retomar: true }));
});

export default router;
