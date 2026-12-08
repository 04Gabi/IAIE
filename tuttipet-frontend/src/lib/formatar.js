export const euros = (v) =>
  Number(v ?? 0).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });

export const dataHora = (iso) =>
  new Date(iso).toLocaleString("pt-PT", { dateStyle: "medium", timeStyle: "short" });

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const doisDigitos = (n) => String(n).padStart(2, "0");

/** "20 nov 2026, 10:00" (com hora) ou "12 nov 2026" (sem hora), como nos mockups */
export function dataCurta(iso, { hora = false } = {}) {
  if (!iso) return "—";
  const d = new Date(iso);
  const dia = `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
  return hora ? `${dia}, ${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}` : dia;
}

/** "18 out" */
export function diaMes(iso) {
  const d = new Date(iso);
  return `${d.getDate()} ${MESES[d.getMonth()]}`;
}

/** Idade a partir da data de nascimento: "6 anos", "1 ano", "5 meses" */
export function idade(dataNascimento) {
  if (!dataNascimento) return null;
  const nasc = new Date(dataNascimento);
  const hoje = new Date();
  let meses = (hoje.getFullYear() - nasc.getFullYear()) * 12 + hoje.getMonth() - nasc.getMonth();
  if (hoje.getDate() < nasc.getDate()) meses -= 1;
  if (meses < 1) return "Menos de 1 mês";
  if (meses < 12) return `${meses} ${meses === 1 ? "mês" : "meses"}`;
  const anos = Math.floor(meses / 12);
  return `${anos} ${anos === 1 ? "ano" : "anos"}`;
}

/** "Ana Ferreira" -> "AF" */
export function iniciais(nome = "") {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (partes[0][0] + ultima).toUpperCase();
}

// Estados das marcações -> texto e cor da etiqueta.
// Migração 003: pendente_pagamento -> confirmado -> em_curso -> concluido | cancelado.
// Os nomes antigos (confirmada, concluida, ...) ficam aceites para dados antigos.
const ESTADOS_MARCACAO = {
  pendente_pagamento: ["Por pagar", "laranja"],
  confirmado: ["Confirmada", "verde"],
  em_curso: ["Em curso", "verde"],
  concluido: ["Concluída", "verde"],
  cancelado: ["Cancelada", "cinzento"],
  confirmada: ["Confirmada", "verde"],
  concluida: ["Concluída", "verde"],
  cancelada: ["Cancelada", "cinzento"],
  expirada: ["Cancelada", "cinzento"],
};

/** Marcação cancelada (inclui os nomes antigos "cancelada" e "expirada") */
export const marcacaoCancelada = (estado) => ["cancelado", "cancelada", "expirada"].includes(estado);

/** Compra a fornecedor já entregue ("entregue" desde a migração 003; antes "recebido") */
export const compraEntregue = (estado) => ["entregue", "recebido"].includes(estado);

export function estadoMarcacao(estado) {
  const [texto, cor] = ESTADOS_MARCACAO[estado] ?? [estado ?? "—", "cinzento"];
  return { texto, cor };
}

/** Para pesquisas: minúsculas e sem acentos ("Ração" -> "racao") */
export const normalizar = (texto = "") =>
  String(texto).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
