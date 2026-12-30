// Envia as compras a fornecedores para o n8n (WF4), que cria a encomenda no Moloni.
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
    .catch((e) => console.error(`[compras] Pedido ${pedidoId} não chegou ao Moloni:`, e.message))
    .then(() => new Promise((r) => setTimeout(r, INTERVALO_MS)));
}
