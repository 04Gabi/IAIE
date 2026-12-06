import { db } from "./supabase.js";

// Regista uma chamada de integração na tabela Log_Integracao (UC5.3).
// Nunca lança erro: falhar a escrever o log não pode partir o pedido.
export async function registarLog({ operacao, sistema, estado, payload, resposta, mensagem_erro }) {
  try {
    const { data, error } = await db
      .from("Log_Integracao")
      .insert({ operacao, sistema, estado, payload, resposta, mensagem_erro })
      .select("log_id")
      .single();
    if (error) throw error;
    return data.log_id;
  } catch (e) {
    console.error("[log] Não foi possível gravar Log_Integracao:", e.message);
    return null;
  }
}
