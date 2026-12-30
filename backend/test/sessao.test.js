import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { erroSessao } from "../src/lib/errors.js";

// Cliente Supabase verdadeiro, com a rede substituída.
const cliente = (fetch) =>
  createClient("http://supabase.test", "chave", { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch } });
const resposta = (status, corpo) => async () => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

test("sessão: sem rede ou com o Supabase em baixo dá 503, não 401", async () => {
  const semRede = await cliente(async () => { throw new TypeError("fetch failed"); }).auth.getUser("x.y.z");
  assert.equal(erroSessao(semRede.error).status, 503);
  const emBaixo = await cliente(resposta(500, { msg: "erro" })).auth.getUser("x.y.z");
  assert.equal(erroSessao(emBaixo.error).status, 503);
});

test("sessão: um token recusado continua a dar 401", async () => {
  const recusado = await cliente(resposta(403, { code: 403, error_code: "bad_jwt", msg: "invalid JWT" })).auth.getUser("x.y.z");
  assert.equal(erroSessao(recusado.error).status, 401);
  assert.equal(erroSessao({ status: 400 }, "Email ou password incorretos.").message, "Email ou password incorretos.");
});
