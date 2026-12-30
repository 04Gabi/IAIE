import { test } from "node:test";
import assert from "node:assert/strict";
import { custoFicticio, payloadEncomenda } from "../src/lib/encomenda.js";

test("encomenda: o custo é metade do preço de venda, arredondado ao cêntimo", () => {
  // os mesmos valores gravados no SAP
  assert.equal(custoFicticio(12.19), 6.1);
  assert.equal(custoFicticio(12.11), 6.06);
  assert.equal(custoFicticio("1.21"), 0.61);
  assert.equal(custoFicticio(7.3), 3.65);
});

test("encomenda: leva o artigo, o fornecedor e o pedido para o WF4", () => {
  const p = payloadEncomenda(
    {
      pedido_id: "P-1",
      quantidade_pedida: 15,
      Produto: { nome: "Coleira", referencia: "TUTTI-BZ-CM", preco: 8.1, moloni_product_id: "7" },
      Fornecedor: { nome: "Pescot Portugal", nif: "509100236", email: "a@b.test", sap_supplier_id: null },
    },
    { documentSetId: "S", taxId: "T", taxValue: 23 }
  );
  assert.equal(p.pedido_id, "P-1");
  assert.equal(p.document_set_id, "S");
  assert.equal(p.fornecedor.nif, "509100236");
  assert.deepEqual(p.itens, [{ moloni_product_id: "7", referencia: "TUTTI-BZ-CM", nome: "Coleira", quantidade: 15, preco_custo: 4.05 }]);
});
