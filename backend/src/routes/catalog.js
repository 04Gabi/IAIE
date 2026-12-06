// Módulo 2 - Catálogo público (UC1.2)
import { Router } from "express";
import { db } from "../lib/supabase.js";
import { check, notFound } from "../lib/errors.js";
import { config } from "../config.js";

const comIva = (v) => Math.round(Number(v) * (1 + config.moloni.taxValue / 100) * 100) / 100;

const router = Router();

const normalizar = (t = "") => t.toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function produtoPublico(p) {
  const stock = (p.Stock_Armazem || []).reduce((s, a) => s + (a.quantidade || 0), 0);
  return {
    tipo: "produto",
    id: p.id_produto,
    nome: p.nome,
    descricao: p.descricao,
    referencia: p.referencia,
    preco: Number(p.preco), // sem IVA
    preco_com_iva: comIva(p.preco),
    imagem_url: p.imagem_url,
    categoria: p.Categoria ? { id: p.Categoria.categoria_id, nome: p.Categoria.nome_categoria } : null,
    stock_disponivel: stock,
    esgotado: stock <= 0,
  };
}

function servicoPublico(s) {
  return {
    tipo: "servico",
    id: s.servico_id,
    nome: s.descricao,
    preco: Number(s.preco_hora), // sem IVA
    preco_com_iva: comIva(s.preco_hora),
    unidade: "hora",
    categoria_animal: s.categoria_animal,
    esgotado: false,
  };
}

const SELECT_PRODUTO = `id_produto, nome, descricao, referencia, preco, imagem_url,
  Categoria ( categoria_id, nome_categoria ), Stock_Armazem ( quantidade )`;

/**
 * GET /api/catalog?tipo=produto|servico&categoria=<uuid>&q=texto&ordem=preco_asc|preco_desc|nome
 * Lista produtos e serviços ativos (o stock vem de Stock_Armazem no Supabase).
 */
router.get("/", async (req, res) => {
  const { tipo, categoria, q, ordem } = req.query;
  let itens = [];

  if (!tipo || tipo === "produto") {
    let query = db.from("Produto").select(SELECT_PRODUTO).eq("ativo", true);
    if (categoria) query = query.eq("categoria_id", categoria);
    itens.push(...check(await query, "Produto").map(produtoPublico));
  }
  if ((!tipo || tipo === "servico") && !categoria) {
    itens.push(...check(await db.from("Servico").select("*").eq("ativo", true), "Servico").map(servicoPublico));
  }

  if (q) {
    const f = normalizar(q);
    itens = itens.filter((i) =>
      [i.nome, i.descricao, i.referencia, i.categoria?.nome, i.categoria_animal].some((v) => normalizar(v ?? "").includes(f))
    );
  }

  const ordenar = {
    preco_asc: (a, b) => a.preco - b.preco,
    preco_desc: (a, b) => b.preco - a.preco,
    nome: (a, b) => a.nome.localeCompare(b.nome, "pt"),
  }[ordem] ?? ((a, b) => a.nome.localeCompare(b.nome, "pt"));

  res.json({ total: itens.length, itens: itens.sort(ordenar) });
});

/** GET /api/catalog/categorias */
router.get("/categorias", async (_req, res) => {
  res.json(check(await db.from("Categoria").select("*").order("nome_categoria"), "Categoria"));
});

/** GET /api/catalog/produtos/:id */
router.get("/produtos/:id", async (req, res) => {
  const p = check(
    await db.from("Produto").select(SELECT_PRODUTO).eq("id_produto", req.params.id).eq("ativo", true).maybeSingle(),
    "Produto"
  );
  if (!p) throw notFound("Produto não encontrado.");
  res.json(produtoPublico(p));
});

/** GET /api/catalog/servicos/:id */
router.get("/servicos/:id", async (req, res) => {
  const s = check(
    await db.from("Servico").select("*").eq("servico_id", req.params.id).eq("ativo", true).maybeSingle(),
    "Servico"
  );
  if (!s) throw notFound("Serviço não encontrado.");
  res.json(servicoPublico(s));
});

export default router;
