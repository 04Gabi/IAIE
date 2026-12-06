import { config } from "../config.js";
import { badGateway } from "./errors.js";
import { registarLog } from "./logs.js";

// Chama um webhook n8n (POST JSON) e devolve a resposta em JSON.
// Cada chamada fica registada em Log_Integracao, com o payload, para
// poder ser reprocessada a partir do painel de administração.
export async function chamarWebhook(path, payload, { log = true, method = "POST" } = {}) {
  const url = `${config.n8n.webhookUrl}/${path}`;
  let resposta;
  let corpo;

  try {
    resposta = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify(payload),
      signal: AbortSignal.timeout(config.n8n.timeoutMs),
    });
    const texto = await resposta.text();
    try {
      corpo = texto ? JSON.parse(texto) : {};
    } catch {
      corpo = { raw: texto };
    }
  } catch (e) {
    const msg = e.name === "TimeoutError"
      ? `n8n não respondeu em ${config.n8n.timeoutMs} ms (${path})`
      : `n8n inacessível em ${url}: ${e.message}. O n8n está a correr e o workflow ativo?`;
    if (log) await registarLog({ operacao: path, sistema: "n8n", estado: "erro", payload, mensagem_erro: msg });
    throw badGateway(msg);
  }

  if (!resposta.ok || corpo?.status === "erro") {
    const msg = corpo?.message || corpo?.mensagem || `n8n devolveu HTTP ${resposta.status} (${path})`;
    if (log) await registarLog({ operacao: path, sistema: "n8n", estado: "erro", payload, resposta: corpo, mensagem_erro: msg });
    throw badGateway(msg, corpo);
  }

  if (log) await registarLog({ operacao: path, sistema: "n8n", estado: "sucesso", payload, resposta: corpo });
  return corpo;
}
