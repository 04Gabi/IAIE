// Acesso a dados de agenda partilhado por clientes, funcionários e gestor.
import { config } from "../config.js";
import { db } from "./supabase.js";
import { check } from "./errors.js";
import { ESTADOS_OCUPAM_AGENDA } from "./agenda.js";

const DIA_MS = 24 * 3600 * 1000;

// Funcionários ativos e marcações que possam colidir na janela [inicio-1 dia, inicio+8 dias].
export async function carregarAgenda(inicio) {
  const t = new Date(inicio).getTime();
  const [funcionarios, marcacoes] = await Promise.all([
    db.from("Funcionario").select("cod_func, nome, especialidade").eq("ativo", true).then((r) => check(r, "Funcionario")),
    db
      .from("Marcacao")
      .select("marcacao_id, cod_func, data_hora, duracao_horas, estado, expira_em")
      .in("estado", ESTADOS_OCUPAM_AGENDA)
      .gte("data_hora", new Date(t - DIA_MS).toISOString())
      .lte("data_hora", new Date(t + 8 * DIA_MS).toISOString())
      .then((r) => check(r, "Marcacao")),
  ]);
  return { funcionarios, marcacoes };
}

export const horario = () => ({ openHour: config.bookings.openHour, closeHour: config.bookings.closeHour });

// Liberta marcações não pagas depois de BOOKING_HOLD_MINUTES (corre periodicamente).
export async function expirarMarcacoesPendentes() {
  const { data, error } = await db
    .from("Marcacao")
    .update({ estado: "expirada" })
    .eq("estado", "pendente_pagamento")
    .lt("expira_em", new Date().toISOString())
    .select("marcacao_id");
  if (error) console.error("[expirar] erro:", error.message);
  else if (data.length) console.log(`[expirar] ${data.length} marcação(ões) libertada(s).`);
}

export const SELECT_MARCACAO = `marcacao_id, data_hora, duracao_horas, estado, morada_servico, expira_em, cod_func,
  Servico ( servico_id, descricao, preco_hora, categoria_animal ),
  Funcionario ( cod_func, nome ),
  Cliente ( cliente_id, nome, telemovel )`;
