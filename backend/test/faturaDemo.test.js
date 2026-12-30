import test from "node:test";
import assert from "node:assert/strict";
import { gerarPdfDemo, numeroDemo, temPdfMoloni } from "../src/lib/faturaDemo.js";

const fatura = (n = 1) => ({
  fatura_id: "e1cb0bb8-755d-4a7b-a28d-f082eb1f5a65",
  numero_documento: "Rascunho DI 1",
  moloni_invoice_id: "1",
  valor_total: 9.96 * n,
  metodo_pagamento: "Simulado",
  data_emissao: "2026-12-30",
  Cliente: { nome: "João Conceição", nif: "293540039", morada: "Rua de Teste 10", codigo_postal: "4800-058", cidade: "Guimarães" },
  Item_Encomenda: Array.from({ length: n }, () => ({ quantidade: 1, preco_unitario: 8.1, Produto: { nome: "Coleira Ajustável M" } })),
});
const paginas = (pdf) => pdf.toString("latin1").match(/\/Type \/Page\b/g).length;

test("PDF de demonstração: uma página numa compra pequena, várias numa grande", async () => {
  const pequeno = await gerarPdfDemo(fatura());
  assert.equal(pequeno.subarray(0, 5).toString(), "%PDF-");
  assert.equal(paginas(pequeno), 1);
  assert.equal(paginas(await gerarPdfDemo(fatura(40))), 2);
});

test("PDF de demonstração: aceita cliente sem morada e serviços", async () => {
  const f = fatura();
  f.Cliente = { nome: "Ana" };
  f.Item_Encomenda = [
    { quantidade: 1, preco_unitario: 12, Marcacao: { data_hora: "2026-12-30T10:00:00Z", duracao_horas: 1, Servico: { descricao: "Passeio de cão" } } },
  ];
  assert.equal(paginas(await gerarPdfDemo(f)), 1);
});

test("O número de demonstração não se confunde com uma série fiscal", () => {
  assert.equal(numeroDemo(fatura()), "DEMO-2026/E1CB0BB8");
});

test("Só as Faturas-Recibo fechadas usam o PDF do Moloni", () => {
  const f = fatura();
  assert.equal(temPdfMoloni(f), false);
  assert.equal(temPdfMoloni({ ...f, numero_documento: "Rascunho FR 1" }), false);
  assert.equal(temPdfMoloni({ ...f, numero_documento: "FR M/4" }), true);
  assert.equal(temPdfMoloni({ ...f, numero_documento: "FR TP2026/101", moloni_invoice_id: null }), false);
});
