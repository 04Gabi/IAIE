// Ajudas para o histórico do cliente (/api/client/history)

/** Produtos comprados numa fatura (ignora linhas que são marcações de serviços) */
export function produtosDe(fatura) {
  return (fatura.Item_Encomenda ?? []).filter((i) => i.Produto);
}

/** Separa as marcações em futuras (mais próxima primeiro) e passadas. */
export function separarMarcacoes(marcacoes = []) {
  const agora = Date.now();
  const futuras = marcacoes
    .filter((m) => new Date(m.data_hora).getTime() >= agora)
    .sort((a, b) => new Date(a.data_hora) - new Date(b.data_hora));
  const passadas = marcacoes.filter((m) => new Date(m.data_hora).getTime() < agora);
  return { futuras, passadas };
}
