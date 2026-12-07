// Carrinho, pagamento e faturação (UC2.3)
import { Router } from "express";
import { config } from "../config.js";
import { db } from "../lib/supabase.js";
import { badRequest, check, conflict, HttpError, notFound } from "../lib/errors.js";
import { calcularTotais, emitirFaturaMoloni } from "../lib/faturacao.js";
import { criarPagamento, modoPagamento, verificarPagamento } from "../lib/payments.js";
import { registarLog } from "../lib/logs.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("cliente"));

// Constrói as linhas do carrinho a partir da BD (nunca confiar em preços vindos do browser).
async function montarLinhas(clienteId, produtosPedido = [], marcacoesPedido = []) {
  const linhas = [];

  if (produtosPedido.length) {
    const ids = produtosPedido.map((p) => p.id_produto);
    const produtos = check(
      await db.from("Produto").select("id_produto, nome, preco, ativo, Stock_Armazem(quantidade)").in("id_produto", ids),
      "Produto"
    );
    for (const pedido of produtosPedido) {
      const qtd = Number(pedido.quantidade);
      if (!Number.isInteger(qtd) || qtd < 1) throw badRequest("Quantidade inválida no carrinho.");
      const p = produtos.find((x) => x.id_produto === pedido.id_produto);
      if (!p || !p.ativo) throw notFound(`Produto ${pedido.id_produto} não existe.`);
      const stock = p.Stock_Armazem.reduce((s, a) => s + a.quantidade, 0);
      if (stock < qtd) throw conflict(`Stock insuficiente para "${p.nome}" (disponível: ${stock}).`, { id_produto: p.id_produto, stock });
      linhas.push({ tipo: "produto", id_produto: p.id_produto, nome: p.nome, quantidade: qtd, preco_unitario: Number(p.preco) });
    }
  }

  if (marcacoesPedido.length) {
    const marcacoes = check(
      await db
        .from("Marcacao")
        .select("marcacao_id, cliente_id, estado, expira_em, duracao_horas, data_hora, Servico(descricao, preco_hora)")
        .in("marcacao_id", marcacoesPedido),
      "Marcacao"
    );
    for (const id of marcacoesPedido) {
      const m = marcacoes.find((x) => x.marcacao_id === id);
      if (!m || m.cliente_id !== clienteId) throw notFound(`Marcação ${id} não encontrada.`);
      if (m.estado !== "pendente_pagamento" || new Date(m.expira_em) < new Date()) {
        throw conflict("A reserva da marcação expirou. Volta a agendar o serviço.", { marcacao_id: id });
      }
      linhas.push({
        tipo: "servico",
        marcacao_id: m.marcacao_id,
        nome: `${m.Servico.descricao} (${Number(m.duracao_horas)}h)`,
        // 1 linha por marcação: quantidade 1, preço = preço/hora x horas
        quantidade: 1,
        preco_unitario: Math.round(Number(m.Servico.preco_hora) * Number(m.duracao_horas) * 100) / 100,
      });
    }
  }

  if (!linhas.length) throw badRequest("O carrinho está vazio.");
  return linhas;
}

/**
 * POST /api/checkout/quote  body: { produtos: [{id_produto, quantidade}], marcacoes: [marcacao_id] }
 * Só calcula o resumo (subtotal, IVA, total) sem criar nada.
 */
router.post("/quote", async (req, res) => {
  const linhas = await montarLinhas(req.user.cliente_id, req.body?.produtos, req.body?.marcacoes);
  res.json({ linhas, ...calcularTotais(linhas) });
});

/**
 * POST /api/checkout   body igual ao /quote
 * Cria a intenção de pagamento (Stripe ou simulada) e a Fatura em estado "pendente".
 * O frontend confirma o pagamento com o client_secret (Stripe Elements) e depois chama /confirm.
 */
router.post("/", async (req, res) => {
  const { produtos = [], marcacoes = [] } = req.body ?? {};
  const linhas = await montarLinhas(req.user.cliente_id, produtos, marcacoes);
  const totais = calcularTotais(linhas);

  const pagamento = await criarPagamento({
    valor: totais.total,
    clienteId: req.user.cliente_id,
    descricao: `Tutti Pet - ${linhas.length} artigo(s)`,
  });

  const fatura = check(
    await db
      .from("Fatura")
      .insert({
        cliente_id: req.user.cliente_id,
        valor_total: totais.total,
        estado_pagamento: "pendente",
        estado_faturacao: "pendente",
        metodo_pagamento: pagamento.modo === "stripe" ? "Cartão (Stripe)" : "Simulado",
        stripe_payment_id: pagamento.id,
      })
      .select("fatura_id")
      .single(),
    "Fatura"
  );

  check(
    await db.from("Item_Encomenda").insert(
      linhas.map((l) => ({
        fatura_id: fatura.fatura_id,
        id_produto: l.id_produto ?? null,
        marcacao_id: l.marcacao_id ?? null,
        quantidade: l.quantidade,
        preco_unitario: l.preco_unitario,
      }))
    ),
    "Item_Encomenda"
  );

  // Dá tempo ao cliente para pagar sem perder a vaga.
  if (marcacoes.length) {
    const novoPrazo = new Date(Date.now() + config.bookings.holdMinutes * 60000).toISOString();
    await db.from("Marcacao").update({ expira_em: novoPrazo }).in("marcacao_id", marcacoes);
  }

  res.status(201).json({
    fatura_id: fatura.fatura_id,
    pagamento: { modo: modoPagamento, payment_id: pagamento.id, client_secret: pagamento.client_secret },
    linhas,
    ...totais,
  });
});

/**
 * POST /api/checkout/confirm  body: { fatura_id }
 * Verifica o pagamento, dá baixa de stock, confirma marcações e emite a Fatura-Recibo no Moloni.
 * Se o Moloni falhar o pagamento fica registado e a fatura pode ser reprocessada no /admin.
 */
router.post("/confirm", async (req, res) => {
  const faturaId = req.body?.fatura_id;
  if (!faturaId) throw badRequest("fatura_id em falta.");

  const f = check(
    await db
      .from("Fatura")
      .select("fatura_id, cliente_id, valor_total, estado_pagamento, stripe_payment_id, Item_Encomenda(id_produto, marcacao_id, quantidade)")
      .eq("fatura_id", faturaId)
      .maybeSingle(),
    "Fatura"
  );
  if (!f || f.cliente_id !== req.user.cliente_id) throw notFound("Fatura não encontrada.");

  if (f.estado_pagamento !== "pago") {
    const v = await verificarPagamento(f.stripe_payment_id, Number(f.valor_total));
    if (!v.pago) throw new HttpError(402, `Pagamento ainda não concluído (${v.estado ?? "pendente"}).`);

    // Só um pedido "ganha" esta transição (evita baixar stock duas vezes).
    const ganhou = check(
      await db.from("Fatura").update({ estado_pagamento: "pago" }).eq("fatura_id", f.fatura_id).eq("estado_pagamento", "pendente").select("fatura_id"),
      "Fatura"
    );

    if (ganhou.length) {
      for (const item of f.Item_Encomenda.filter((i) => i.id_produto)) {
        const { error } = await db.rpc("baixar_stock", { p_produto: item.id_produto, p_quantidade: item.quantidade });
        if (error) {
          await registarLog({ operacao: "baixar-stock", sistema: "supabase", estado: "erro", payload: item, mensagem_erro: error.message });
        }
      }
      const marcacoes = f.Item_Encomenda.map((i) => i.marcacao_id).filter(Boolean);
      if (marcacoes.length) {
        check(await db.from("Marcacao").update({ estado: "confirmada", expira_em: null }).in("marcacao_id", marcacoes), "Marcacao");
      }
    }
  }

  let aviso = null;
  let fatura;
  try {
    fatura = await emitirFaturaMoloni(f.fatura_id);
  } catch (e) {
    aviso = "Pagamento confirmado. A fatura será emitida assim que o Moloni responder.";
    console.error("[checkout] Moloni falhou:", e.message);
    fatura = check(await db.from("Fatura").select("*").eq("fatura_id", f.fatura_id).single(), "Fatura");
  }

  res.json({ status: "pago", aviso, fatura });
});

export default router;
