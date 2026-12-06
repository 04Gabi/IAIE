// Pagamentos: Stripe (modo de teste) ou "simulado" para demos sem Stripe.
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { config } from "../config.js";
import { badRequest } from "./errors.js";

const stripe =
  config.payments.mode === "stripe" && config.payments.stripeSecretKey
    ? new Stripe(config.payments.stripeSecretKey)
    : null;

if (config.payments.mode === "stripe" && !stripe) {
  console.warn("[pagamentos] PAYMENT_MODE=stripe mas STRIPE_SECRET_KEY vazio; a usar modo simulado.");
}

export const modoPagamento = stripe ? "stripe" : "simulado";

export async function criarPagamento({ valor, clienteId, descricao }) {
  if (!stripe) {
    const id = `sim_${randomUUID()}`;
    return { id, client_secret: null, modo: "simulado" };
  }
  const intent = await stripe.paymentIntents.create({
    amount: Math.round(valor * 100), // cêntimos
    currency: "eur",
    description: descricao,
    metadata: { cliente_id: clienteId },
    automatic_payment_methods: { enabled: true },
  });
  return { id: intent.id, client_secret: intent.client_secret, modo: "stripe" };
}

// Confirma junto da Stripe que o pagamento foi mesmo cobrado.
export async function verificarPagamento(paymentId, valorEsperado) {
  if (paymentId.startsWith("sim_")) {
    if (stripe) throw badRequest("Pagamentos simulados não são aceites com a Stripe ativa.");
    return { pago: true, metodo: "Simulado" };
  }
  if (!stripe) throw badRequest("Stripe não configurada no backend.");
  const intent = await stripe.paymentIntents.retrieve(paymentId);
  const pago = intent.status === "succeeded" && intent.amount_received === Math.round(valorEsperado * 100);
  return { pago, estado: intent.status, metodo: "Cartão (Stripe)" };
}
