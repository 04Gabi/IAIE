// Compras a fornecedores no n8n: o WF4 cria a encomenda no Moloni e no SAP; o WF5 dá entrada da mercadoria no SAP.
import { config } from "../config.js";
import { db } from "./supabase.js";
import { check } from "./errors.js";
import { chamarWebhook } from "./n8n.js";
import { payloadEncomenda } from "./encomenda.js";

const INTERVALO_MS = 1200; // o Moloni aceita cerca de 1 pedido por segundo
let fila = Promise.resolve();

async function encomendar(pedidoId) {
  const pedido = check(
    await db
      .from("Compra_Fornecedor")
      .select("pedido_id, quantidade_pedida, Produto ( nome, referencia, preco, moloni_product_id ), Fornecedor ( nome, nif, email, sap_supplier_id )")
      .eq("pedido_id", pedidoId)
      .single(),
    "Compra_Fornecedor"
  );
  // Sucesso e erro ficam em Log_Integracao; os erros reprocessam-se no painel de administração.
  await chamarWebhook("encomendar-fornecedor", payloadEncomenda(pedido, config.moloni));
}

/**
 * Põe a encomenda na fila, sem fazer o gestor esperar. Vai uma de cada vez: em
 * "encomendar todos", duas em simultâneo criariam o mesmo fornecedor duas vezes.
 */
export function enviarEncomenda(pedidoId) {
  if (!config.n8n.comprasAtivas) return;
  fila = fila
    .then(() => encomendar(pedidoId))
    .catch((e) => console.error(`[compras] Pedido ${pedidoId} não chegou ao Moloni e ao SAP:`, e.message))
    .then(() => new Promise((r) => setTimeout(r, INTERVALO_MS)));
}

/**
 * Regista a entrada da mercadoria no SAP (WF5) e só termina quando o SAP confirma.
 * Repetir é seguro: se a ordem já foi recebida, o WF5 devolve o documento existente.
 */
export async function receberNoSap(pedidoId) {
  if (!config.n8n.comprasAtivas) return null;
  const p = check(
    await db.from("Compra_Fornecedor").select("pedido_id, quantidade_pedida, Produto ( referencia )").eq("pedido_id", pedidoId).single(),
    "Compra_Fornecedor"
  );
  return chamarWebhook("receber-encomenda", { pedido_id: p.pedido_id, referencia: p.Produto.referencia, quantidade: p.quantidade_pedida });
}

/** Acerta já o stock do Moloni (WF2), em vez de esperar pela próxima sincronização. */
export function acertarMoloni() {
  if (!config.n8n.comprasAtivas) return;
  chamarWebhook("sincronizar-catalogo", null, { method: "GET" }).catch((e) => console.error("[compras] WF2 não arrancou:", e.message));
}
