// Emissão única da fatura, com um Supabase e um n8n falsos (nada sai deste computador).
import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

const ID = "11111111-1111-4111-8111-111111111111";
let fatura, chamadas, n8nFalha;

const corpoDe = async (req) => {
  let t = "";
  for await (const c of req) t += c;
  return t ? JSON.parse(t) : {};
};

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const corpo = await corpoDe(req);
  const responder = (estado, dados) => {
    res.writeHead(estado, { "Content-Type": "application/json" });
    res.end(JSON.stringify(dados));
  };

  if (url.pathname === "/webhook/emitir-fatura") {
    chamadas++;
    await new Promise((r) => setTimeout(r, 200));
    if (n8nFalha) return responder(502, { status: "erro", message: "Moloni em baixo" });
    return responder(200, { status: "sucesso", document_id: 900 + chamadas, numero_documento: `DI ${900 + chamadas}` });
  }
  if (url.pathname === "/rest/v1/Log_Integracao") return responder(201, []);
  if (url.pathname !== "/rest/v1/Fatura") return responder(404, { message: url.pathname });

  // Como na BD: filtra e altera de uma só vez.
  const filtro = url.searchParams.get("estado_faturacao");
  const aceites = filtro?.replace(/^(eq\.|in\.\(|)/, "").replace(/[)"]/g, "").split(",");
  const serve = !aceites || aceites.includes(fatura.estado_faturacao);
  if (req.method === "PATCH" && serve) Object.assign(fatura, corpo);
  const linhas = serve ? [{ ...fatura }] : [];
  responder(200, req.headers.accept?.includes("pgrst.object") ? linhas[0] : linhas);
});
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${servidor.address().port}`;
Object.assign(process.env, {
  SUPABASE_URL: base, SUPABASE_ANON_KEY: "x", SUPABASE_SERVICE_ROLE_KEY: "x",
  N8N_WEBHOOK_URL: `${base}/webhook`, N8N_TIMEOUT_MS: "1000",
});

// Duas cópias do módulo = dois backends ligados à mesma base de dados.
const a = await import("../src/lib/faturacao.js?backend=a");
const b = await import("../src/lib/faturacao.js?backend=b");

beforeEach(() => {
  chamadas = 0;
  n8nFalha = false;
  fatura = {
    fatura_id: ID, valor_total: 9.96, estado_pagamento: "pago", estado_faturacao: "pendente", moloni_invoice_id: null,
    Cliente: { moloni_customer_id: 1, nome: "Teste" },
    Item_Encomenda: [{ quantidade: 1, preco_unitario: 8.1, Produto: { nome: "Coleira", referencia: "TUTTI-BZ-CM", moloni_product_id: 2 }, Marcacao: null }],
  };
});
after(() => {
  servidor.close();
  servidor.closeAllConnections();
});

test("emissão: pedidos simultâneos no mesmo backend dão um só documento", async () => {
  const r = await Promise.all([1, 2, 3, 4, 5].map(() => a.emitirFaturaMoloni(ID)));
  assert.equal(chamadas, 1);
  assert.ok(r.every((f) => f.numero_documento === "DI 901"));
});

test("emissão: pedidos simultâneos em dois backends dão um só documento", async () => {
  const r = await Promise.all([a.emitirFaturaMoloni(ID), b.emitirFaturaMoloni(ID)]);
  assert.equal(chamadas, 1);
  assert.deepEqual(r.map((f) => f.numero_documento), ["DI 901", "DI 901"]);
});

test("emissão: uma falha fica em erro, avisa os dois pedidos e pode repetir-se", async () => {
  n8nFalha = true;
  const r = await Promise.allSettled([a.emitirFaturaMoloni(ID), b.emitirFaturaMoloni(ID)]);
  assert.ok(r.every((x) => x.status === "rejected"));
  assert.equal(chamadas, 1);
  assert.equal(fatura.estado_faturacao, "erro");
  n8nFalha = false;
  assert.equal((await a.emitirFaturaMoloni(ID)).estado_faturacao, "emitida");
});

test("emissão: interrompida a meio, só o admin a retoma", async () => {
  fatura.estado_faturacao = "em_emissao";
  await assert.rejects(a.emitirFaturaMoloni(ID), /ainda está a ser emitida/);
  assert.equal(chamadas, 0);
  assert.equal((await a.emitirFaturaMoloni(ID, { retomar: true })).estado_faturacao, "emitida");
  assert.equal(chamadas, 1);
});
