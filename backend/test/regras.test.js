import { test } from "node:test";
import assert from "node:assert/strict";
import { validarNIF } from "../src/lib/nif.js";
import { escolherFuncionario, ocupaAgenda, sugerirAlternativas, dentroDoHorario } from "../src/lib/agenda.js";

test("NIF: aceita válidos e rejeita inválidos", () => {
  assert.equal(validarNIF("123456789"), true);
  assert.equal(validarNIF("501964843"), true);
  assert.equal(validarNIF("123456780"), false); // dígito de controlo errado
  assert.equal(validarNIF("12345678"), false); // 8 dígitos
  assert.equal(validarNIF("423456789"), false); // começa por 4
  assert.equal(validarNIF(""), false);
});

const funcs = [{ cod_func: "A" }, { cod_func: "B" }];
const as10 = "2030-06-10T09:00:00Z"; // 10h em Lisboa (verão, UTC+1)

test("agenda: escolhe funcionário livre e com menos carga", () => {
  const marcacoes = [
    { cod_func: "A", data_hora: as10, duracao_horas: 2, estado: "confirmada" },
    { cod_func: "B", data_hora: "2030-06-10T14:00:00Z", duracao_horas: 1, estado: "confirmada" },
  ];
  // às 10h30 o A está ocupado -> B
  assert.equal(escolherFuncionario(funcs, marcacoes, "2030-06-10T09:30:00Z", 1), "B");
  // às 12h ambos livres, ambos com 1 marcação -> o primeiro
  assert.equal(escolherFuncionario(funcs, marcacoes, "2030-06-10T11:00:00Z", 1), "A");
});

test("agenda: marcações canceladas ou expiradas não ocupam", () => {
  const agora = new Date("2030-06-01T00:00:00Z");
  assert.equal(ocupaAgenda({ estado: "cancelada" }, agora), false);
  assert.equal(ocupaAgenda({ estado: "pendente_pagamento", expira_em: "2030-05-31T23:00:00Z" }, agora), false);
  assert.equal(ocupaAgenda({ estado: "pendente_pagamento", expira_em: "2030-06-01T00:10:00Z" }, agora), true);

  const marcacoes = funcs.map((f) => ({ cod_func: f.cod_func, data_hora: as10, duracao_horas: 1, estado: "cancelada" }));
  assert.equal(escolherFuncionario(funcs, marcacoes, as10, 1, agora), "A");
});

test("agenda: sem vagas sugere alternativas dentro do horário", () => {
  const agora = new Date("2030-06-01T00:00:00Z");
  const marcacoes = funcs.map((f) => ({ cod_func: f.cod_func, data_hora: as10, duracao_horas: 3, estado: "confirmada" }));
  assert.equal(escolherFuncionario(funcs, marcacoes, as10, 1, agora), null);
  const alt = sugerirAlternativas(funcs, marcacoes, as10, 1, { openHour: 8, closeHour: 20 }, { agora });
  assert.equal(alt[0], "2030-06-10T12:00:00.000Z"); // 13h Lisboa, logo após as 3h ocupadas
  assert.equal(alt.length, 3);
});

test("horário: respeita abertura e fecho (hora de Lisboa)", () => {
  const h = { openHour: 8, closeHour: 20 };
  assert.equal(dentroDoHorario("2030-06-10T06:00:00Z", 1, h), false); // 7h
  assert.equal(dentroDoHorario("2030-06-10T07:00:00Z", 1, h), true); // 8h
  assert.equal(dentroDoHorario("2030-06-10T18:30:00Z", 1, h), false); // 19h30 + 1h
});
