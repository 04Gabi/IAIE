// Painel do gestor (UC4.1 reatribuição, UC4.2 compras, UC4.3 dashboard)
import { Router } from "express";
import { config } from "../config.js";
import { db } from "../lib/supabase.js";
import { badRequest, check, conflict, notFound, requireFields } from "../lib/errors.js";
import { intervalo, ocupaAgenda, sobrepoe } from "../lib/agenda.js";
import { acertarMoloni, enviarEncomenda, receberNoSap } from "../lib/compras.js";
import { SELECT_MARCACAO } from "../lib/marcacoes.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("gestor"));

const DIA_MS = 86400000;

function periodo(query, diasPorOmissao = 30) {
  const ate = query.ate ? new Date(`${query.ate}T23:59:59`) : new Date();
  const de = query.de ? new Date(query.de) : new Date(ate.getTime() - diasPorOmissao * DIA_MS);
  if (Number.isNaN(de.getTime()) || Number.isNaN(ate.getTime())) throw badRequest("Datas inválidas (usar YYYY-MM-DD).");
  return { de, ate };
}

/* ---------------------------- Equipa e marcações ---------------------------- */

/** GET /api/manager/funcionarios */
router.get("/funcionarios", async (_req, res) => {
  res.json(check(await db.from("Funcionario").select("*").order("nome"), "Funcionario"));
});

/** GET /api/manager/bookings?estado=&de=&ate= */
router.get("/bookings", async (req, res) => {
  // por omissão: de hoje até daqui a 14 dias
  const inicio = req.query.de ? new Date(req.query.de) : new Date(new Date().setHours(0, 0, 0, 0));
  const fim = req.query.ate ? new Date(`${req.query.ate}T23:59:59`) : new Date(inicio.getTime() + 14 * DIA_MS);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) throw badRequest("Datas inválidas (usar YYYY-MM-DD).");
  let q = db.from("Marcacao").select(SELECT_MARCACAO).gte("data_hora", inicio.toISOString()).lte("data_hora", fim.toISOString()).order("data_hora");
  if (req.query.estado) q = q.eq("estado", req.query.estado);
  res.json(check(await q, "Marcacao"));
});

/** PATCH /api/manager/bookings/:id/reassign  body: { cod_func } */
router.patch("/bookings/:id/reassign", async (req, res) => {
  requireFields(req.body, ["cod_func"]);
  const m = check(
    await db.from("Marcacao").select("marcacao_id, cod_func, data_hora, duracao_horas, estado").eq("marcacao_id", req.params.id).maybeSingle(),
    "Marcacao"
  );
  if (!m) throw notFound("Marcação não encontrada.");
  if (!["pendente_pagamento", "confirmada"].includes(m.estado)) throw conflict(`Não se reatribui uma marcação "${m.estado}".`);

  const func = check(await db.from("Funcionario").select("cod_func, ativo").eq("cod_func", req.body.cod_func).maybeSingle(), "Funcionario");
  if (!func?.ativo) throw notFound("Funcionário não encontrado ou inativo.");

  const alvo = intervalo(m);
  const agenda = check(
    await db
      .from("Marcacao")
      .select("marcacao_id, data_hora, duracao_horas, estado, expira_em")
      .eq("cod_func", func.cod_func)
      .neq("marcacao_id", m.marcacao_id)
      .gte("data_hora", new Date(alvo.inicio - DIA_MS).toISOString())
      .lte("data_hora", new Date(alvo.fim + DIA_MS).toISOString()),
    "Marcacao"
  );
  const choque = agenda.find((x) => ocupaAgenda(x) && sobrepoe(intervalo(x), alvo));
  if (choque) throw conflict("O funcionário já tem uma marcação nesse horário.", { marcacao_em_conflito: choque.marcacao_id });

  res.json(
    check(await db.from("Marcacao").update({ cod_func: func.cod_func }).eq("marcacao_id", m.marcacao_id).select(SELECT_MARCACAO).single(), "Marcacao")
  );
});

/* ---------------------------- Stock e compras ---------------------------- */

async function stockPorProduto() {
  const produtos = check(
    await db.from("Produto").select(`id_produto, nome, referencia, stock_minimo,
      Fornecedor ( fornecedor_id, nome, email, sap_supplier_id ),
      Stock_Armazem ( quantidade, Armazem ( armazem_id, nome_armazem ) )`).eq("ativo", true),
    "Produto"
  );
  const pendentes = check(await db.from("Compra_Fornecedor").select("id_produto, quantidade_pedida").eq("estado", "pendente"), "Compra_Fornecedor");

  return produtos.map((p) => {
    const total = p.Stock_Armazem.reduce((s, a) => s + a.quantidade, 0);
    const encomendado = pendentes.filter((c) => c.id_produto === p.id_produto).reduce((s, c) => s + c.quantidade_pedida, 0);
    return {
      id_produto: p.id_produto,
      nome: p.nome,
      referencia: p.referencia,
      stock_total: total,
      stock_minimo: p.stock_minimo,
      alerta: total <= p.stock_minimo,
      ja_encomendado: encomendado,
      sugestao_encomenda: Math.max(0, p.stock_minimo * 2 - total - encomendado),
      fornecedor: p.Fornecedor,
      armazens: p.Stock_Armazem.map((a) => ({ ...a.Armazem, quantidade: a.quantidade })),
    };
  });
}

/** GET /api/manager/stock?alertas=true */
router.get("/stock", async (req, res) => {
  let lista = await stockPorProduto();
  if (req.query.alertas === "true") lista = lista.filter((p) => p.alerta);
  res.json(lista);
});

/** GET /api/manager/purchases?estado=pendente */
router.get("/purchases", async (req, res) => {
  let q = db
    .from("Compra_Fornecedor")
    .select("*, Produto ( nome, referencia ), Fornecedor ( nome, email, sap_supplier_id ), Armazem ( nome_armazem )")
    .order("data_pedido", { ascending: false });
  if (req.query.estado) q = q.eq("estado", req.query.estado);
  res.json(check(await q, "Compra_Fornecedor"));
});

/**
 * POST /api/manager/purchases  body: { id_produto, quantidade, fornecedor_id? }
 * Por omissão usa o fornecedor associado ao produto. Recusa se já houver pedido pendente.
 */
router.post("/purchases", async (req, res) => {
  requireFields(req.body, ["id_produto", "quantidade"]);
  const qtd = Number(req.body.quantidade);
  if (!Number.isInteger(qtd) || qtd < 1) throw badRequest("Quantidade inválida.");

  const p = check(await db.from("Produto").select("id_produto, fornecedor_id").eq("id_produto", req.body.id_produto).maybeSingle(), "Produto");
  if (!p) throw notFound("Produto não encontrado.");
  const fornecedorId = req.body.fornecedor_id || p.fornecedor_id;
  if (!fornecedorId) throw badRequest("O produto não tem fornecedor associado; indica fornecedor_id.");

  const pendente = check(
    await db.from("Compra_Fornecedor").select("pedido_id").eq("id_produto", p.id_produto).eq("estado", "pendente").limit(1),
    "Compra_Fornecedor"
  );
  if (pendente.length && !req.body.forcar) {
    throw conflict("Já existe uma compra pendente para este produto (envia forcar: true para duplicar).", { pedido_id: pendente[0].pedido_id });
  }

  const criado = check(
    await db.from("Compra_Fornecedor").insert({ id_produto: p.id_produto, fornecedor_id: fornecedorId, quantidade_pedida: qtd, estado: "pendente" }).select().single(),
    "Compra_Fornecedor"
  );
  enviarEncomenda(criado.pedido_id);
  res.status(201).json(criado);
});

/**
 * PATCH /api/manager/purchases/:id/receive  body: { armazem_id } -> dá entrada do stock
 * O SAP regista primeiro. Se falhar, a compra volta a "pendente" e o stock não muda em lado nenhum.
 */
router.patch("/purchases/:id/receive", async (req, res) => {
  requireFields(req.body, ["armazem_id"]);
  const pedido = check(await db.from("Compra_Fornecedor").select("*").eq("pedido_id", req.params.id).maybeSingle(), "Compra_Fornecedor");
  if (!pedido) throw notFound("Pedido não encontrado.");

  const marcado = check(
    await db
      .from("Compra_Fornecedor")
      .update({ estado: "recebido", data_rececao: new Date().toISOString().slice(0, 10), armazem_id: req.body.armazem_id })
      .eq("pedido_id", pedido.pedido_id)
      .eq("estado", "pendente")
      .select(),
    "Compra_Fornecedor"
  );
  if (!marcado.length) throw conflict(`O pedido já está "${pedido.estado === "pendente" ? "recebido" : pedido.estado}".`);

  let sap;
  try {
    sap = await receberNoSap(pedido.pedido_id);
    check(
      await db.rpc("entrar_stock", { p_produto: pedido.id_produto, p_armazem: req.body.armazem_id, p_quantidade: pedido.quantidade_pedida }),
      "entrar_stock"
    );
  } catch (e) {
    await db
      .from("Compra_Fornecedor")
      .update({ estado: "pendente", data_rececao: null, armazem_id: pedido.armazem_id })
      .eq("pedido_id", pedido.pedido_id);
    throw e;
  }
  acertarMoloni();
  res.json({ ...marcado[0], sap_material_document: sap?.sap_material_document ?? null });
});

/* ---------------------------- Dashboard ---------------------------- */

/** GET /api/manager/dashboard?de=YYYY-MM-DD&ate=YYYY-MM-DD (últimos 30 dias por omissão) */
router.get("/dashboard", async (req, res) => {
  const { de, ate } = periodo(req.query);
  const [faturas, itens, marcacoes, funcionarios, stock] = await Promise.all([
    db.from("Fatura").select("valor_total, estado_pagamento, estado_faturacao, data_emissao")
      .gte("data_emissao", de.toISOString().slice(0, 10)).lte("data_emissao", ate.toISOString().slice(0, 10)),
    db.from("Item_Encomenda").select("quantidade, preco_unitario, Produto ( nome ), Fatura!inner ( estado_pagamento, data_emissao )")
      .eq("Fatura.estado_pagamento", "pago").gte("Fatura.data_emissao", de.toISOString().slice(0, 10)).not("id_produto", "is", null),
    db.from("Marcacao").select("data_hora, duracao_horas, estado, Servico ( descricao )")
      .in("estado", ["confirmada", "em_curso", "concluida"]).gte("data_hora", de.toISOString()).lte("data_hora", ate.toISOString()),
    db.from("Funcionario").select("cod_func", { count: "exact", head: true }).eq("ativo", true),
    stockPorProduto(),
  ]);

  const fat = check(faturas, "Fatura");
  const pagas = fat.filter((f) => f.estado_pagamento === "pago");
  const vendasPorDia = {};
  for (const f of pagas) vendasPorDia[f.data_emissao] = (vendasPorDia[f.data_emissao] ?? 0) + Number(f.valor_total);

  const contar = (lista, chave) =>
    Object.entries(lista.reduce((acc, x) => ({ ...acc, [chave(x)]: (acc[chave(x)] ?? 0) + (x._peso ?? 1) }), {}))
      .map(([nome, total]) => ({ nome, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

  const marc = check(marcacoes, "Marcacao");
  const horasMarcadas = marc.reduce((s, m) => s + Number(m.duracao_horas), 0);
  const dias = Math.max(1, Math.round((ate - de) / DIA_MS));
  const horasDisponiveis = (funcionarios.count ?? 0) * dias * (config.bookings.closeHour - config.bookings.openHour);

  res.json({
    periodo: { de: de.toISOString().slice(0, 10), ate: ate.toISOString().slice(0, 10) },
    vendas: {
      total: Math.round(pagas.reduce((s, f) => s + Number(f.valor_total), 0) * 100) / 100,
      numero_faturas: pagas.length,
      por_dia: Object.entries(vendasPorDia).map(([data, total]) => ({ data, total })).sort((a, b) => a.data.localeCompare(b.data)),
    },
    faturas_por_estado: {
      emitidas: pagas.filter((f) => f.estado_faturacao === "emitida").length,
      por_emitir: pagas.filter((f) => ["pendente", "em_emissao"].includes(f.estado_faturacao)).length,
      com_erro: pagas.filter((f) => f.estado_faturacao === "erro").length,
    },
    servicos_mais_requisitados: contar(marc, (m) => m.Servico?.descricao ?? "?"),
    produtos_mais_vendidos: contar(check(itens, "Item_Encomenda").map((i) => ({ ...i, _peso: i.quantidade })), (i) => i.Produto?.nome ?? "?"),
    taxa_ocupacao: horasDisponiveis ? Math.round((horasMarcadas / horasDisponiveis) * 1000) / 10 : 0,
    alertas_stock: stock.filter((p) => p.alerta).length,
  });
});

export default router;
