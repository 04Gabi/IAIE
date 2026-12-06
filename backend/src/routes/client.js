// Área pessoal do cliente (UC2.3): histórico e PDF das faturas
import { Router } from "express";
import { db } from "../lib/supabase.js";
import { check, conflict, forbidden, notFound } from "../lib/errors.js";
import { obterLinkPdf } from "../lib/moloni.js";
import { SELECT_MARCACAO } from "../lib/marcacoes.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const clientRouter = Router();
export const invoicesRouter = Router();

clientRouter.use(requireAuth, requireRole("cliente"));
invoicesRouter.use(requireAuth);

/** GET /api/client/history -> { marcacoes, faturas } */
clientRouter.get("/history", async (req, res) => {
  const [marcacoes, faturas] = await Promise.all([
    db.from("Marcacao").select(SELECT_MARCACAO).eq("cliente_id", req.user.cliente_id).order("data_hora", { ascending: false }),
    db
      .from("Fatura")
      .select(`fatura_id, numero_documento, valor_total, estado_pagamento, estado_faturacao, metodo_pagamento, data_emissao,
        Item_Encomenda ( quantidade, preco_unitario, Produto ( nome ), Marcacao ( data_hora, Servico ( descricao ) ) )`)
      .eq("cliente_id", req.user.cliente_id)
      .neq("estado_pagamento", "pendente")
      .order("criado_em", { ascending: false }),
  ]);
  res.json({ marcacoes: check(marcacoes, "Marcacao"), faturas: check(faturas, "Fatura") });
});

/** PATCH /api/client/profile  body: { morada?, telemovel?, codigo_postal?, cidade? } */
clientRouter.patch("/profile", async (req, res) => {
  const permitidos = ["morada", "telemovel", "codigo_postal", "cidade"];
  const alteracoes = Object.fromEntries(Object.entries(req.body ?? {}).filter(([k]) => permitidos.includes(k)));
  res.json(
    check(await db.from("Cliente").update(alteracoes).eq("cliente_id", req.user.cliente_id).select().single(), "Cliente")
  );
});

/**
 * GET /api/invoices/:id/pdf -> { url }  (dono da fatura, gestor ou admin)
 * Pede ao Moloni o link temporário do PDF da Fatura-Recibo.
 */
invoicesRouter.get("/:id/pdf", async (req, res) => {
  const f = check(
    await db.from("Fatura").select("fatura_id, cliente_id, moloni_invoice_id, estado_faturacao").eq("fatura_id", req.params.id).maybeSingle(),
    "Fatura"
  );
  if (!f) throw notFound("Fatura não encontrada.");
  const dono = req.user.role === "cliente" && f.cliente_id === req.user.cliente_id;
  if (!dono && !["gestor", "admin"].includes(req.user.role)) throw forbidden();
  if (f.estado_faturacao !== "emitida" || !f.moloni_invoice_id) throw conflict("A fatura ainda não foi emitida no Moloni.");
  res.json({ url: await obterLinkPdf(f.moloni_invoice_id) });
});
