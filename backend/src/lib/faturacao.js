// Emissão da Fatura-Recibo no Moloni através do n8n (WF3) e totais com IVA.
import { config } from "../config.js";
import { db } from "./supabase.js";
import { check, notFound } from "./errors.js";
import { chamarWebhook } from "./n8n.js";

const cent = (v) => Math.round(v * 100) / 100;

// Os preços na BD (e no Moloni) são SEM IVA; o IVA é calculado por linha,
// arredondado ao cêntimo, como o Moloni faz, para o pagamento bater certo.
export function calcularTotais(linhas, taxa = config.moloni.taxValue) {
  let subtotal = 0;
  let iva = 0;
  for (const l of linhas) {
    const liquido = cent(l.preco_unitario * l.quantidade);
    subtotal += liquido;
    iva += cent((liquido * taxa) / 100);
  }
  return { subtotal: cent(subtotal), iva: cent(iva), total: cent(subtotal + iva), taxa_iva: taxa };
}

// Nome da linha na fatura: o produto, ou o serviço com a duração e a data.
export const nomeItem = (i) =>
  i.Produto?.nome ??
  `${i.Marcacao?.Servico?.descricao ?? "Serviço"} ${Number(i.Marcacao?.duracao_horas ?? 1)}h (${new Date(i.Marcacao?.data_hora).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })})`;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const aDecorrer = new Map(); // emissões deste processo, por fatura_id

/**
 * Pede ao WF3 (webhook "emitir-fatura") o documento Moloni de uma Fatura já paga
 * (Documento Interno ou Fatura-Recibo, conforme MOLONI_DOCUMENT_TYPE)
 * e guarda o número/ID do Moloni. Idempotente: dois pedidos ao mesmo tempo
 * (ex.: /confirm e o webhook da Stripe) dão um só documento e uma só saída de stock.
 * retomar: usado pelo admin; volta a pedir uma emissão que ficou interrompida a meio.
 */
export function emitirFaturaMoloni(faturaId, { retomar = false } = {}) {
  let emissao = aDecorrer.get(faturaId);
  if (!emissao) {
    emissao = emitir(faturaId, retomar).finally(() => aDecorrer.delete(faturaId));
    aDecorrer.set(faturaId, emissao);
  }
  return emissao;
}

// Só um pedido passa a fatura a "em_emissao", mesmo com vários backends ligados à mesma BD.
async function reservar(faturaId, estados) {
  const ganhou = check(
    await db
      .from("Fatura")
      .update({ estado_faturacao: "em_emissao" })
      .eq("fatura_id", faturaId)
      .in("estado_faturacao", estados)
      .select("fatura_id"),
    "Fatura"
  );
  return ganhou.length > 0;
}

// Outro pedido está a emitir: espera pelo resultado. Devolve null se não terminar a tempo.
async function esperarEmissao(faturaId) {
  const limite = Date.now() + config.n8n.timeoutMs * 1.2; // o outro desiste ao fim de timeoutMs
  for (;;) {
    const f = check(await db.from("Fatura").select("*").eq("fatura_id", faturaId).single(), "Fatura");
    if (f.estado_faturacao === "emitida") return f;
    if (f.estado_faturacao !== "em_emissao") throw new Error("A emissão da fatura falhou noutro pedido.");
    if (Date.now() >= limite) return null;
    await esperar(500);
  }
}

async function emitir(faturaId, retomar) {
  const f = check(
    await db
      .from("Fatura")
      .select(`fatura_id, valor_total, metodo_pagamento, stripe_payment_id, estado_pagamento, estado_faturacao, moloni_invoice_id,
        Cliente ( moloni_customer_id, nome ),
        Item_Encomenda ( quantidade, preco_unitario,
          Produto ( nome, referencia, moloni_product_id ),
          Marcacao ( data_hora, duracao_horas, Servico ( descricao, moloni_product_id ) ) )`)
      .eq("fatura_id", faturaId)
      .maybeSingle(),
    "Fatura"
  );
  if (!f) throw notFound("Fatura não encontrada.");
  if (f.estado_faturacao === "emitida") return f;
  if (f.estado_pagamento !== "pago") throw new Error("Só se emite Fatura-Recibo depois do pagamento.");

  const payload = {
    fatura_id: f.fatura_id,
    moloni_customer_id: f.Cliente?.moloni_customer_id,
    document_set_id: config.moloni.documentSetId,
    payment_method_id: config.moloni.paymentMethodId,
    document_status: config.moloni.documentStatus,
    document_type: config.moloni.documentType,
    valor_total: Number(f.valor_total),
    observacoes: `Pagamento ${f.metodo_pagamento ?? ""} ref. ${f.stripe_payment_id ?? "-"}`,
    tax_id: config.moloni.taxId,
    tax_value: config.moloni.taxValue,
    itens: f.Item_Encomenda.map((i) => ({
      moloni_product_id: i.Produto?.moloni_product_id ?? i.Marcacao?.Servico?.moloni_product_id ?? null,
      nome: nomeItem(i),
      referencia: i.Produto?.referencia ?? null, // código do artigo no SAP (TUTTI-...)
      tem_stock: Boolean(i.Produto), // o WF3 só desconta stock de produtos, não de serviços
      quantidade: i.quantidade,
      preco_unitario: Number(i.preco_unitario),
    })),
  };

  if (!(await reservar(faturaId, ["pendente", "erro"]))) {
    const feita = await esperarEmissao(faturaId);
    if (feita) return feita;
    // Interrompida a meio. O WF3 procura primeiro no Moloni, por isso não cria outro documento.
    if (!retomar || !(await reservar(faturaId, ["em_emissao"]))) throw new Error("A fatura ainda está a ser emitida.");
  }

  try {
    const r = await chamarWebhook("emitir-fatura", payload);
    return check(
      await db
        .from("Fatura")
        .update({
          estado_faturacao: "emitida",
          moloni_invoice_id: String(r.document_id),
          numero_documento: r.numero_documento ?? `Doc. ${r.document_id}`,
        })
        .eq("fatura_id", faturaId)
        .select()
        .single(),
      "Fatura"
    );
  } catch (e) {
    await db.from("Fatura").update({ estado_faturacao: "erro" }).eq("fatura_id", faturaId).eq("estado_faturacao", "em_emissao");
    throw e;
  }
}
