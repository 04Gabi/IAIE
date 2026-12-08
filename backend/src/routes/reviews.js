// UC2.6 - Avaliações (ficheiro novo; não altera as rotas existentes).
// Registar em src/app.js, junto às outras rotas:
//   import reviewsRoutes from "./routes/reviews.js";
//   app.use("/api/reviews", reviewsRoutes);
//
// GET  /api/reviews?produto=<id>&limite=20   público: avaliações mais recentes (todas ou de um produto)
// GET  /api/reviews/medias                   público: média e n.º de avaliações por produto (para o catálogo)
// GET  /api/reviews/minhas                   cliente: as avaliações do próprio cliente
// POST /api/reviews                          cliente: { nota, comentario?, marcacao_id? | id_produto? }
import { Router } from "express";
import { db } from "../lib/supabase.js";
import { badRequest, check, conflict, notFound } from "../lib/errors.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

const SELECT = `avaliacao_id, nota, comentario, data_avaliacao, id_produto, marcacao_id,
  Cliente ( nome ), Produto ( nome ), Marcacao ( Servico ( descricao ) )`;

// Só o primeiro nome do cliente é público (RGPD)
const publica = (r) => ({
  avaliacao_id: r.avaliacao_id,
  nota: r.nota,
  comentario: r.comentario,
  data_avaliacao: r.data_avaliacao,
  cliente: (r.Cliente?.nome ?? "Cliente").split(" ")[0],
  tipo: r.id_produto ? "produto" : "servico",
  id_produto: r.id_produto,
  alvo: r.Produto?.nome ?? r.Marcacao?.Servico?.descricao ?? null,
});

/** GET /api/reviews?produto=<id>&limite=20 */
router.get("/", async (req, res) => {
  const limite = Math.min(Number(req.query.limite) || 20, 100);
  let q = db.from("Avaliacao").select(SELECT).order("data_avaliacao", { ascending: false }).limit(limite);
  if (req.query.produto) q = q.eq("id_produto", req.query.produto);
  res.json(check(await q, "Avaliacao").map(publica));
});

/** GET /api/reviews/medias -> [{ id_produto, media, total }] */
router.get("/medias", async (_req, res) => {
  const linhas = check(await db.from("Avaliacao").select("id_produto, nota").not("id_produto", "is", null), "Avaliacao");
  const porProduto = {};
  for (const l of linhas) {
    const p = (porProduto[l.id_produto] ??= { id_produto: l.id_produto, soma: 0, total: 0 });
    p.soma += l.nota;
    p.total += 1;
  }
  res.json(Object.values(porProduto).map((p) => ({ id_produto: p.id_produto, media: Math.round((p.soma / p.total) * 10) / 10, total: p.total })));
});

/** GET /api/reviews/minhas */
router.get("/minhas", requireAuth, requireRole("cliente"), async (req, res) => {
  res.json(
    check(
      await db.from("Avaliacao").select(SELECT).eq("cliente_id", req.user.cliente_id).order("data_avaliacao", { ascending: false }),
      "Avaliacao"
    ).map(publica)
  );
});

/**
 * POST /api/reviews  body: { nota (1-5), comentario?, marcacao_id? | id_produto? }
 * UC2.6: só se avalia uma marcação "concluida" do próprio cliente ou um produto de uma fatura paga sua.
 * FA02: se já existir avaliação, é atualizada em vez de criar outra.
 */
router.post("/", requireAuth, requireRole("cliente"), async (req, res) => {
  const { nota, comentario, marcacao_id, id_produto } = req.body ?? {};
  const n = Number(nota);
  if (!Number.isInteger(n) || n < 1 || n > 5) throw badRequest("A nota tem de ser um número inteiro de 1 a 5.");
  if (Boolean(marcacao_id) === Boolean(id_produto)) throw badRequest("Indica marcacao_id OU id_produto.");
  const clienteId = req.user.cliente_id;

  if (marcacao_id) {
    const m = check(await db.from("Marcacao").select("cliente_id, estado").eq("marcacao_id", marcacao_id).maybeSingle(), "Marcacao");
    if (!m || m.cliente_id !== clienteId) throw notFound("Marcação não encontrada.");
    if (m.estado !== "concluida") throw conflict("Só é possível avaliar depois de o serviço estar concluído (UC2.6 FA01).");
  } else {
    const compras = check(
      await db
        .from("Item_Encomenda")
        .select("linha_id, Fatura!inner ( cliente_id, estado_pagamento )")
        .eq("id_produto", id_produto)
        .eq("Fatura.cliente_id", clienteId)
        .eq("Fatura.estado_pagamento", "pago")
        .limit(1),
      "Item_Encomenda"
    );
    if (!compras.length) throw conflict("Só é possível avaliar produtos que compraste.");
  }

  // FA02: avaliação já existente -> edita
  let q = db.from("Avaliacao").select("avaliacao_id").eq("cliente_id", clienteId);
  q = marcacao_id ? q.eq("marcacao_id", marcacao_id) : q.eq("id_produto", id_produto);
  const existente = check(await q.maybeSingle(), "Avaliacao");

  const dados = { nota: n, comentario: comentario || null, data_avaliacao: new Date().toISOString() };
  const r = existente
    ? check(await db.from("Avaliacao").update(dados).eq("avaliacao_id", existente.avaliacao_id).select(SELECT).single(), "Avaliacao")
    : check(
        await db
          .from("Avaliacao")
          .insert({ ...dados, cliente_id: clienteId, marcacao_id: marcacao_id || null, id_produto: id_produto || null })
          .select(SELECT)
          .single(),
        "Avaliacao"
      );
  res.status(existente ? 200 : 201).json(publica(r));
});

export default router;
