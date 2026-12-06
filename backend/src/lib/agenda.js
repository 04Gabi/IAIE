// Regras de agenda (funções puras, testadas em test/agenda.test.js).
// Sem acesso à base de dados: recebem as listas já carregadas.

const HORA_MS = 3600 * 1000;

export const ESTADOS_OCUPAM_AGENDA = ["pendente_pagamento", "confirmada", "em_curso", "concluida"];

export function intervalo(marcacao) {
  const inicio = new Date(marcacao.data_hora).getTime();
  return { inicio, fim: inicio + Number(marcacao.duracao_horas || 1) * HORA_MS };
}

export function sobrepoe(a, b) {
  return a.inicio < b.fim && b.inicio < a.fim;
}

// Uma marcação pendente de pagamento deixa de ocupar a agenda quando expira.
export function ocupaAgenda(marcacao, agora = new Date()) {
  const estado = String(marcacao.estado || "").toLowerCase();
  if (!ESTADOS_OCUPAM_AGENDA.includes(estado)) return false;
  if (estado === "pendente_pagamento" && marcacao.expira_em) {
    return new Date(marcacao.expira_em) > agora;
  }
  return true;
}

// Hora decimal em Lisboa (ex: 14.5 = 14h30), independente do fuso do servidor.
export function horaLisboa(date) {
  const parts = new Intl.DateTimeFormat("pt-PT", {
    timeZone: "Europe/Lisbon",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === "hour").value);
  const m = Number(parts.find((p) => p.type === "minute").value);
  return h + m / 60;
}

export function dentroDoHorario(inicio, duracaoHoras, { openHour, closeHour }) {
  const h = horaLisboa(new Date(inicio));
  return h >= openHour && h + duracaoHoras <= closeHour;
}

// Devolve o cod_func livre com menos marcações nesse dia, ou null.
export function escolherFuncionario(funcionarios, marcacoes, inicio, duracaoHoras, agora = new Date()) {
  const pedido = { inicio: new Date(inicio).getTime(), fim: new Date(inicio).getTime() + duracaoHoras * HORA_MS };
  const ativas = marcacoes.filter((m) => m.cod_func && ocupaAgenda(m, agora));
  const diaPedido = new Date(inicio).toDateString();

  const livres = funcionarios
    .filter((f) => !ativas.some((m) => m.cod_func === f.cod_func && sobrepoe(intervalo(m), pedido)))
    .map((f) => ({
      cod_func: f.cod_func,
      carga: ativas.filter(
        (m) => m.cod_func === f.cod_func && new Date(m.data_hora).toDateString() === diaPedido
      ).length,
    }))
    .sort((a, b) => a.carga - b.carga);

  return livres[0]?.cod_func ?? null;
}

// Próximos horários (de hora a hora) com pelo menos um funcionário livre.
export function sugerirAlternativas(funcionarios, marcacoes, inicio, duracaoHoras, horario, { quantidade = 3, agora = new Date() } = {}) {
  const sugestoes = [];
  let t = new Date(inicio).getTime() + HORA_MS;
  const limite = t + 7 * 24 * HORA_MS;

  while (sugestoes.length < quantidade && t < limite) {
    if (t > agora.getTime() && dentroDoHorario(t, duracaoHoras, horario)) {
      const func = escolherFuncionario(funcionarios, marcacoes, t, duracaoHoras, agora);
      if (func) sugestoes.push(new Date(t).toISOString());
    }
    t += HORA_MS;
  }
  return sugestoes;
}
