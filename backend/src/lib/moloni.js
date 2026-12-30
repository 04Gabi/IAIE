// Chamadas diretas e curtas ao Moloni (PDF da fatura, artigos de serviço).
// O access_token é o que o WF0 do n8n mantém renovado em config_tokens.
import { config } from "../config.js";
import { db } from "./supabase.js";
import { badGateway, check } from "./errors.js";
import { registarLog } from "./logs.js";

const BASE = "https://api.moloni.pt/v1";

async function obterToken() {
  const row = check(
    await db.from("config_tokens").select("access_token").eq("servico", "moloni").maybeSingle(),
    "config_tokens"
  );
  if (!row?.access_token) throw badGateway("Sem access_token do Moloni em config_tokens (corre o WF0 no n8n).");
  return row.access_token;
}

// O Moloni aceita form-urlencoded com arrays em notação a[0][b].
function toForm(obj, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v !== null && typeof v === "object") toForm(v, key, out);
    else if (v !== undefined) out.append(key, String(v));
  }
  return out;
}

export async function moloniPost(endpoint, params, { operacao = endpoint } = {}) {
  const token = await obterToken();
  const payload = { company_id: config.moloni.companyId, ...params };
  const res = await fetch(`${BASE}/${endpoint}/?access_token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: toForm(payload),
    signal: AbortSignal.timeout(20000),
  });
  const body = await res.json().catch(() => ({}));

  // O Moloni devolve 200 mesmo com erros de validação: {error}, valid 0 ou um array
  // de erros, em texto ("5 product_id") ou com {code}.
  const falhou =
    !res.ok || body?.error || body?.valid === 0 || (Array.isArray(body) && (typeof body[0] === "string" || body[0]?.code));
  if (falhou) {
    const msg = `Moloni ${endpoint} falhou: ${JSON.stringify(body).slice(0, 300)}`;
    await registarLog({ operacao, sistema: "moloni", estado: "erro", payload, resposta: body, mensagem_erro: msg });
    throw badGateway(msg, body);
  }
  return body;
}

export async function obterLinkPdf(documentId) {
  const body = await moloniPost("documents/getPDFLink", { document_id: documentId }, { operacao: "moloni-pdf" });
  if (body.url) return body.url;
  if (body.path) return `https://www.moloni.pt/downloads/index.php?action=getDownload&${body.path}`;
  throw badGateway("O Moloni não devolveu link para o PDF.", body);
}

// Cria ou atualiza um serviço da Tutti Pet como artigo faturável (UC5.2).
export async function guardarServicoMoloni(servico) {
  const m = config.moloni;
  const artigo = {
    category_id: m.servicesCategoryId,
    type: 2, // 2 = serviço
    name: servico.descricao,
    summary: `Serviço Tutti Pet (${servico.categoria_animal || "geral"})`,
    // o fim do UUID: os serviços de teste começam todos por 7e570000
    reference: `SRV-${servico.servico_id.slice(-8).toUpperCase()}`,
    price: Number(servico.preco_hora).toFixed(2),
    unit_id: m.unitId,
    has_stock: 0,
    taxes: [{ tax_id: m.taxId, value: m.taxValue, order: 1, cumulative: 0 }],
  };

  if (servico.moloni_product_id) {
    await moloniPost("products/update", { product_id: servico.moloni_product_id, ...artigo }, { operacao: "moloni-servico" });
    return servico.moloni_product_id;
  }
  const criado = await moloniPost("products/insert", artigo, { operacao: "moloni-servico" });
  if (!criado.product_id) throw badGateway("O Moloni não devolveu o código do serviço.", criado);
  return String(criado.product_id);
}
