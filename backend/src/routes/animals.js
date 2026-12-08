// UC2.5 - Gerir Animais do Cliente (ficheiro novo; não altera as rotas existentes).
// Registar em src/app.js, ANTES de app.use("/api/client", clientRouter):
//   import animalsRoutes from "./routes/animals.js";
//   app.use("/api/client/animals", animalsRoutes);
import { Router } from "express";
import { db } from "../lib/supabase.js";
import { badRequest, check, conflict, notFound, requireFields } from "../lib/errors.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("cliente"));

const CAMPOS = ["nome", "especie", "raca", "sexo", "data_nascimento", "peso_kg", "vacinas", "observacoes", "foto_url"];

// O formulário do frontend chama "notas" ao campo observacoes do DER: aceita os dois nomes.
const paraFrontend = (a) => ({ ...a, notas: a.observacoes });

function limpar(entrada = {}) {
  const body = { ...entrada };
  if (body.notas !== undefined && body.observacoes === undefined) body.observacoes = body.notas;
  const dados = Object.fromEntries(
    CAMPOS.filter((k) => body[k] !== undefined).map((k) => [k, body[k] === "" ? null : body[k]])
  );
  if (dados.data_nascimento && new Date(dados.data_nascimento) > new Date()) {
    throw badRequest("A data de nascimento não pode ser no futuro.", { campo: "data_nascimento" });
  }
  return dados;
}

async function doCliente(id, clienteId) {
  const a = check(await db.from("Animal").select("*").eq("animal_id", id).maybeSingle(), "Animal");
  if (!a || a.cliente_id !== clienteId || !a.ativo) throw notFound("Animal não encontrado.");
  return a;
}

/** GET /api/client/animals */
router.get("/", async (req, res) => {
  const lista = check(
    await db.from("Animal").select("*").eq("cliente_id", req.user.cliente_id).eq("ativo", true).order("nome"),
    "Animal"
  );
  res.json(lista.map(paraFrontend));
});

/** POST /api/client/animals  body: { nome, especie, raca?, sexo?, data_nascimento?, peso_kg?, vacinas?, notas?, foto_url? } */
router.post("/", async (req, res) => {
  requireFields(req.body, ["nome", "especie"]);
  const animal = check(
    await db.from("Animal").insert({ ...limpar(req.body), cliente_id: req.user.cliente_id }).select().single(),
    "Animal"
  );
  res.status(201).json(paraFrontend(animal));
});

/** PUT /api/client/animals/:id */
router.put("/:id", async (req, res) => {
  await doCliente(req.params.id, req.user.cliente_id);
  res.json(paraFrontend(check(await db.from("Animal").update(limpar(req.body)).eq("animal_id", req.params.id).select().single(), "Animal")));
});

/**
 * DELETE /api/client/animals/:id  (UC2.5)
 * FA02: com marcações ativas (Pendente de Pagamento, Confirmado ou Em Curso) -> recusa.
 * FA03: sem marcações ativas -> inativa o registo (fica no histórico das marcações passadas).
 */
router.delete("/:id", async (req, res) => {
  const a = await doCliente(req.params.id, req.user.cliente_id);
  const ativas = check(
    await db.from("Marcacao").select("marcacao_id").eq("animal_id", a.animal_id)
      .in("estado", ["pendente_pagamento", "confirmada", "em_curso"]).limit(1),
    "Marcacao"
  );
  if (ativas.length) throw conflict("O animal tem marcações ativas. Cancela-as antes de o remover.");
  check(await db.from("Animal").update({ ativo: false }).eq("animal_id", a.animal_id), "Animal");
  res.status(204).end();
});

export default router;
