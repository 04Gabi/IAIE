// Volta a autorizar o Moloni quando o refresh_token expira (14 dias sem o WF0 correr).
// Uso, na pasta backend/:  node scripts/moloni-autorizar.mjs
//
// Pede a client secret, o utilizador e a password do Moloni no terminal. A password
// não é guardada. Grava access_token, refresh_token e client_secret em config_tokens,
// de onde o WF0 (n8n) os passa a renovar.
// Pedido: https://www.moloni.pt/dev/autenticacao/ (grant_type=password)
import { createInterface } from "node:readline/promises";
import { config } from "../src/config.js";
import { db } from "../src/lib/supabase.js";

const API = "https://api.moloni.pt/v1";

function sair(msg) {
  console.error(`\n${msg}`);
  process.exit(1);
}

async function perguntar(texto) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const r = await rl.question(texto);
  rl.close();
  return r.trim();
}

// Lê sem mostrar o que se escreve ou cola.
function perguntarSegredo(texto) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    let valor = "";
    stdout.write(texto);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    const ler = (bloco) => {
      // Remove sequências de controlo do terminal (setas, colar entre marcadores).
      for (const c of bloco.replace(/\x1b\[[0-9;]*[A-Za-z~]/g, "")) {
        if (c === "\r" || c === "\n") {
          stdin.off("data", ler);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write(valor ? " (recebido)\n" : "\n");
          resolve(valor);
          return;
        }
        if (c === "\u0003") {
          stdin.setRawMode(false);
          sair("Cancelado. Nada foi alterado.");
        }
        if (c === "\u007f" || c === "\b") valor = valor.slice(0, -1);
        else if (c >= " ") valor += c;
      }
    };
    stdin.on("data", ler);
  });
}

async function pedirJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
}

if (!process.stdin.isTTY) sair("Corre este script diretamente num terminal.");

const { data: linha, error } = await db
  .from("config_tokens").select("client_id").eq("servico", "moloni").maybeSingle();
if (error) sair(`Não consegui ler config_tokens no Supabase: ${error.message}`);

const clientId = linha?.client_id || (await perguntar("Developer ID do Moloni: "));
console.log(`Developer ID: ${clientId}`);
const clientSecret = (await perguntarSegredo("Client secret: ")).trim();
const username = await perguntar("Utilizador do Moloni: ");
const password = await perguntarSegredo("Password do Moloni: ");
if (!clientId || !clientSecret || !username || !password) sair("Faltam dados. Nada foi alterado.");

const grant = await pedirJson(
  `${API}/grant/?${new URLSearchParams({
    grant_type: "password", client_id: clientId, client_secret: clientSecret, username, password,
  })}`
).catch(() => sair("Não consegui contactar o Moloni. Nada foi alterado."));

if (!grant.ok || !grant.body?.access_token || !grant.body?.refresh_token) {
  sair(`O Moloni recusou (${grant.status}): ${grant.body?.error ?? "sem detalhe"} - ${grant.body?.error_description ?? ""}\nNada foi alterado.`);
}

const { error: erroGravar } = await db.from("config_tokens").upsert({
  servico: "moloni",
  client_id: clientId,
  client_secret: clientSecret,
  access_token: grant.body.access_token,
  refresh_token: grant.body.refresh_token,
  atualizado_em: new Date().toISOString(),
});
if (erroGravar) sair(`O Moloni autorizou, mas não consegui gravar no Supabase: ${erroGravar.message}`);
console.log("\nChaves novas gravadas em config_tokens.");

// Só leitura: confirma que a conta vê a empresa usada nos workflows.
const empresas = await pedirJson(
  `${API}/companies/getAll/?access_token=${encodeURIComponent(grant.body.access_token)}`
).catch(() => null);
if (Array.isArray(empresas?.body)) {
  const encontrada = empresas.body.some((e) => String(e.company_id) === String(config.moloni.companyId));
  console.log(encontrada
    ? `Empresa ${config.moloni.companyId} encontrada. Está pronto.`
    : `Atenção: a empresa ${config.moloni.companyId} não aparece nesta conta.`);
} else {
  console.log("As chaves foram gravadas, mas não consegui confirmar a empresa.");
}
process.exit(0);
