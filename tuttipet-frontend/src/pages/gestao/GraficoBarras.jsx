/**
 * Barras verticais como no mockup do Figma (Gestão de Stock → "Vendas por categoria"):
 * a barra maior em verde escuro, as outras em verde claro, valor por cima e nome por baixo.
 *
 * barras: [{ nome, total }]
 * formatar: como mostrar o valor (ex: euros)
 * compacto: barras estreitas para séries longas (ex: vendas por dia); aí só a maior
 *           mostra o valor por cima, as outras mostram-no ao passar o rato.
 */
export default function GraficoBarras({ barras, formatar = (v) => v, unidade = "", compacto = false, descricao }) {
  const maximo = Math.max(...barras.map((b) => b.total), 0);
  const resumo = barras.map((b) => `${b.nome}: ${formatar(b.total)}${unidade}`).join(", ");
  return (
    <div
      className={`grafico-g ${compacto ? "grafico-g--compacto" : ""}`}
      role="img"
      aria-label={`${descricao ?? "Gráfico de barras"}. ${resumo}`}
    >
      {barras.map((b) => {
        const destaque = maximo > 0 && b.total === maximo;
        return (
          <div key={b.nome} className="grafico-g__barra" title={`${b.nome}: ${formatar(b.total)}${unidade}`}>
            <span className={`grafico-g__valor ${compacto && !destaque ? "grafico-g__valor--hover" : ""}`}>
              {formatar(b.total)}
            </span>
            <span
              className={`grafico-g__coluna ${destaque ? "grafico-g__coluna--destaque" : ""}`}
              style={{ height: `${maximo ? Math.max(4, (b.total / maximo) * 135.2) : 4}px` }}
            />
            <span className="grafico-g__nome">{b.nome}</span>
          </div>
        );
      })}
    </div>
  );
}
