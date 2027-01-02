// Botão "Marcar entregue" com um Supabase e um n8n falsos (nada sai deste computador).
import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

const ID = "8f32e0a8-b1c8-49a9-bcf8-6efeb0f6dfe3";
let compra, stock, pedidosSap, sincronizacoes, sapFalha;

const servidor = http.createServer(async (req, res) => {
  let t = "";
  for await (const c of req) t += c;
  const corpo = t ? JSON.parse(t) : {};
  const url = new URL(req.url, "http://x");
  const responder = (estado, dados) => {
    res.writeHead(estado, { "Content-Type": "application/json" });
    res.end(JSON.stringify(dados));
  };
  const linhas = (l) => responder(200, req.headers.accept?.includes("pgrst.object") ? l[0] : l);

  switch (url.pathname) {
    case "/auth/v1/user":
      return responder(200, { id: "u1", email: "gestor@tuttipet.test" });
    case "/rest/v1/Perfil":
      return linhas([{ role: "gestor", cliente_id: null, cod_func: null }]);
    case "/rest/v1/Log_Integracao":
      return responder(201, []);
    case "/rest/v1/rpc/entrar_stock":
      stock += corpo.p_quantidade;
      return responder(200, null);
    case "/rest/v1/Compra_Fornecedor": {
      const estado = url.searchParams.get("estado")?.replace("eq.", "");
      const serve = !estado || estado === compra.estado;
      if (req.method === "PATCH" && serve) Object.assign(compra, corpo);
      return linhas(serve ? [{ ...compra }] : []);
    }
    case "/webhook/receber-encomenda":
      pedidosSap.push(corpo);
      await new Promise((r) => setTimeout(r, 100));
      if (sapFalha) return responder(502, { status: "erro", message: "Período fechado no SAP" });
      return responder(200, { status: "sucesso", sap_material_document: "5000000450/2027" });
    case "/webhook/sincronizar-catalogo":
      sincronizacoes++;
      return responder(200, {});
    default:
      return responder(404, { message: url.pathname });
  }
});
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${servidor.address().port}`;
Object.assign(process.env, {
  SUPABASE_URL: base, SUPABASE_ANON_KEY: "x", SUPABASE_SERVICE_ROLE_KEY: "x",
  N8N_WEBHOOK_URL: `${base}/webhook`, N8N_TIMEOUT_MS: "2000", N8N_COMPRAS_ATIVAS: "true", PAYMENT_MODE: "simulado",
});
const { config } = await import("../src/config.js");
const { app } = await import("../src/app.js");
const api = app.listen(0, "127.0.0.1");
await new Promise((r) => api.once("listening", r));

const receber = async () => {
  const r = await fetch(`http://127.0.0.1:${api.address().port}/api/manager/purchases/${ID}/receive`, {
    method: "PATCH",
    headers: { Authorization: "Bearer x.y.z", "Content-Type": "application/json" },
    body: JSON.stringify({ armazem_id: "a1" }),
  });
  return { http: r.status, ...(await r.json()) };
};

beforeEach(() => {
  compra = { pedido_id: ID, id_produto: "p1", quantidade_pedida: 10, estado: "pendente", data_rececao: null, armazem_id: null, Produto: { referencia: "TUTTI-BZ-CM" } };
  stock = 38;
  pedidosSap = [];
  sincronizacoes = 0;
  sapFalha = false;
  config.n8n.comprasAtivas = true;
});
after(() => {
  for (const s of [api, servidor]) {
    s.close();
    s.closeAllConnections();
  }
});

test("receção: regista no SAP, sobe o stock e acerta o Moloni", async () => {
  const r = await receber();
  assert.equal(r.http, 200);
  assert.equal(r.sap_material_document, "5000000450/2027");
  assert.deepEqual(pedidosSap, [{ pedido_id: ID, referencia: "TUTTI-BZ-CM", quantidade: 10 }]);
  assert.equal(stock, 48);
  assert.equal(compra.estado, "recebido");
  await new Promise((r2) => setTimeout(r2, 100));
  assert.equal(sincronizacoes, 1);
});

test("receção: se o SAP recusar, nada muda e pode repetir-se", async () => {
  sapFalha = true;
  const r = await receber();
  assert.equal(r.http, 502);
  assert.match(r.erro, /Período fechado/);
  assert.deepEqual([stock, compra.estado, compra.data_rececao], [38, "pendente", null]);
  sapFalha = false;
  assert.equal((await receber()).http, 200);
  assert.equal(stock, 48);
  await new Promise((r2) => setTimeout(r2, 100));
  assert.equal(sincronizacoes, 1); // só a receção que correu bem
});

test("receção: dois cliques só recebem uma vez", async () => {
  const r = await Promise.all([receber(), receber()]);
  assert.deepEqual(r.map((x) => x.http).sort(), [200, 409]);
  assert.equal(pedidosSap.length, 1);
  await new Promise((r2) => setTimeout(r2, 100)); // o acerto do Moloni corre em segundo plano
  assert.equal(sincronizacoes, 1);
  assert.equal(stock, 48);
});

test("receção: com as compras desligadas não chama o n8n", async () => {
  config.n8n.comprasAtivas = false;
  assert.equal((await receber()).http, 200);
  await new Promise((r2) => setTimeout(r2, 100));
  assert.deepEqual([pedidosSap.length, sincronizacoes, stock], [0, 0, 48]);
});
