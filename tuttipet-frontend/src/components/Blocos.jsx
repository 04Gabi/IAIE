import "./Blocos.css";

export function Etiqueta({ cor = "verde", children }) {
  return <span className={`etiqueta-bloco etiqueta-bloco--${cor}`}>{children}</span>;
}

export function Painel({ titulo, children, rodape }) {
  return (
    <section className="painel">
      {titulo && <h2 className="painel__titulo">{titulo}</h2>}
      {children}
      {rodape && <p className="painel__rodape">{rodape}</p>}
    </section>
  );
}

export function EstadoCarregamento({ aCarregar, erro, vazio, mensagemVazio, children }) {
  if (aCarregar) return <p className="painel__vazio">A carregar…</p>;
  if (erro) return <p className="painel__vazio painel__vazio--erro">{erro}</p>;
  if (vazio) return <p className="painel__vazio">{mensagemVazio}</p>;
  return children;
}
