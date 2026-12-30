// Pedido enviado ao WF4 (webhook "encomendar-fornecedor"). Sem acesso à BD, para se poder testar.

// O Supabase não guarda preços de compra: usa-se metade do preço de venda sem IVA,
// o mesmo custo fictício dado aos artigos no SAP.
export const custoFicticio = (preco) => Math.round(Number(preco) * 50 + 1e-6) / 100;

export function payloadEncomenda(pedido, moloni) {
  const { Produto: p, Fornecedor: f } = pedido;
  return {
    pedido_id: pedido.pedido_id,
    document_set_id: moloni.documentSetId,
    tax_id: moloni.taxId,
    tax_value: moloni.taxValue,
    fornecedor: { nome: f.nome, nif: f.nif, email: f.email, sap_supplier_id: f.sap_supplier_id },
    itens: [
      {
        moloni_product_id: p.moloni_product_id,
        referencia: p.referencia, // a mesma no SAP e no Moloni (TUTTI-...)
        nome: p.nome,
        quantidade: pedido.quantidade_pedida,
        preco_custo: custoFicticio(p.preco),
      },
    ],
  };
}
