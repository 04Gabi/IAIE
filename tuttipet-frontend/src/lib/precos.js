// Totais do carrinho com o mesmo arredondamento do backend (lib/faturacao.js):
// preços sem IVA na BD, IVA calculado por linha e arredondado ao cêntimo.
export const TAXA_IVA = 23;

const cent = (v) => Math.round(v * 100) / 100;

function somar(linhas, taxa) {
  let liquido = 0;
  let iva = 0;
  for (const { preco, quantidade } of linhas) {
    const l = cent(Number(preco) * quantidade);
    liquido += l;
    iva += cent((l * taxa) / 100);
  }
  return { liquido: cent(liquido), iva: cent(iva), comIva: cent(liquido + iva) };
}

/** produtos: [{preco, quantidade}], marcacoes: [{preco}] (preço total da marcação, sem IVA) */
export function totaisCarrinho(produtos, marcacoes, taxa = TAXA_IVA) {
  const p = somar(produtos, taxa);
  const s = somar(
    marcacoes.map((m) => ({ preco: m.preco, quantidade: 1 })),
    taxa
  );
  return {
    produtos: p.comIva,
    servicos: s.comIva,
    iva: cent(p.iva + s.iva),
    total: cent(p.comIva + s.comIva),
    taxa,
  };
}

/** Preço com IVA de um valor sem IVA */
export const comIva = (valor, taxa = TAXA_IVA) => cent(Number(valor) * (1 + taxa / 100));
