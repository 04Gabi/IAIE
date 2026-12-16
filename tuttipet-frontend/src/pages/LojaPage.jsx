import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SiteCabecalho, SiteRodape } from "../components/Site";
import CartaoProduto from "../components/CartaoProduto";
import { usePublico } from "../lib/usePublico";
import { normalizar } from "../lib/formatar";
import bannerCao from "../assets/loja/banner-cao.png";
import categoriaGato from "../assets/home/categoria-gato.png";
import categoriaOutros from "../assets/home/categoria-outros.png";
import "./LojaPage.css";

// O catálogo não tem o animal como campo: deduz-se do nome e da descrição do produto.
const ANIMAIS = {
  cao: {
    titulo: "Cão",
    descricao: "Ração, snacks, brinquedos, passeio e conforto para o seu melhor amigo.",
    img: bannerCao,
    filtro: (t) => /\bcao\b|\bcaes\b|cachorro|peitoral|coleira|trela/.test(t),
  },
  gato: {
    titulo: "Gato",
    descricao: "Ração, areias, arranhadores e camas para o seu gato.",
    img: categoriaGato,
    filtro: (t) => /\bgato|\bgatos\b|\bareia|arranhador/.test(t),
  },
  outros: {
    titulo: "Outros animais",
    descricao: "Aves, roedores, peixes e tartarugas.",
    img: categoriaOutros,
    filtro: (t) => !/\bcao\b|\bcaes\b|cachorro|peitoral|coleira|trela|\bgato|\bareia|arranhador/.test(t),
  },
};
const TODOS = {
  titulo: "Loja",
  descricao: "Rações, snacks, brinquedos e acessórios para cães, gatos e outros animais.",
  img: bannerCao,
  filtro: () => true,
};

const ORDENS = {
  relevantes: ["Mais relevantes", (a, b) => Number(a.esgotado) - Number(b.esgotado) || a.nome.localeCompare(b.nome, "pt")],
  preco_asc: ["Preço: mais baixo", (a, b) => a.preco_com_iva - b.preco_com_iva],
  preco_desc: ["Preço: mais alto", (a, b) => b.preco_com_iva - a.preco_com_iva],
  nome: ["Nome (A-Z)", (a, b) => a.nome.localeCompare(b.nome, "pt")],
};

const POR_PAGINA = 9;

export default function LojaPage() {
  const [params, setParams] = useSearchParams();
  const animal = ANIMAIS[params.get("animal")] ? params.get("animal") : null;
  const info = ANIMAIS[animal] ?? TODOS;
  const q = params.get("q") ?? "";
  const escolhidas = (params.get("categoria") ?? "").split(",").filter(Boolean);
  const ordem = ORDENS[params.get("ordem")] ? params.get("ordem") : "relevantes";
  const pagina = Math.max(1, Number(params.get("pagina")) || 1);

  const [precoMax, setPrecoMax] = useState(null);
  const [soComStock, setSoComStock] = useState(false);

  const catalogo = usePublico("/api/catalog?tipo=produto");
  const categoriasApi = usePublico("/api/catalog/categorias");

  // Muda um parâmetro do URL (e volta à página 1)
  function definir(nome, valor) {
    const novos = new URLSearchParams(params);
    if (valor) novos.set(nome, valor);
    else novos.delete(nome);
    if (nome !== "pagina") novos.delete("pagina");
    setParams(novos);
  }

  const doAnimal = useMemo(() => {
    const termo = normalizar(q);
    return (catalogo.dados?.itens ?? []).filter((p) => {
      const texto = normalizar(`${p.nome} ${p.descricao ?? ""}`);
      const pesquisa = normalizar(`${texto} ${p.referencia ?? ""} ${p.categoria?.nome ?? ""}`);
      return info.filtro(texto) && (!termo || pesquisa.includes(termo));
    });
  }, [catalogo.dados, info, q]);

  const maiorPreco = Math.ceil(Math.max(0, ...doAnimal.map((p) => p.preco_com_iva)));
  const limite = precoMax ?? maiorPreco;

  // Categorias com produtos neste animal, com a contagem
  const categorias = (categoriasApi.dados ?? [])
    .map((c) => ({ ...c, total: doAnimal.filter((p) => p.categoria?.id === c.categoria_id).length }))
    .filter((c) => c.total > 0);

  const filtrados = doAnimal
    .filter((p) => !escolhidas.length || escolhidas.includes(p.categoria?.id))
    .filter((p) => p.preco_com_iva <= limite)
    .filter((p) => !soComStock || !p.esgotado)
    .sort(ORDENS[ordem][1]);

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas);
  const visiveis = filtrados.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);

  function alternarCategoria(id) {
    const novas = escolhidas.includes(id) ? escolhidas.filter((c) => c !== id) : [...escolhidas, id];
    definir("categoria", novas.join(","));
  }

  return (
    <div className="site loja-pagina">
      <SiteCabecalho />
      <main className="loja">
        <nav className="migalhas" aria-label="Caminho">
          <Link to="/">Início</Link>
          <span aria-hidden="true">›</span>
          {animal ? <Link to="/loja">Loja</Link> : <span aria-current="page">Loja</span>}
          {animal && (
            <>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{info.titulo}</span>
            </>
          )}
        </nav>

        <section className="banner-loja">
          <div className="banner-loja__texto">
            <h1>{q ? `Pesquisa: “${q}”` : info.titulo}</h1>
            <p>{info.descricao}</p>
            <span className="banner-loja__tag">
              {doAnimal.length} {doAnimal.length === 1 ? "produto" : "produtos"}
            </span>
          </div>
          <img src={info.img} alt="" className="banner-loja__img" />
        </section>

        <div className="chips-loja" role="group" aria-label="Categorias">
          <button
            type="button"
            className={!escolhidas.length ? "chip chip--ativo" : "chip"}
            aria-pressed={!escolhidas.length}
            onClick={() => definir("categoria", "")}
          >
            Todos
          </button>
          {categorias.map((c) => (
            <button
              key={c.categoria_id}
              type="button"
              className={escolhidas.length === 1 && escolhidas[0] === c.categoria_id ? "chip chip--ativo" : "chip"}
              aria-pressed={escolhidas.length === 1 && escolhidas[0] === c.categoria_id}
              onClick={() => definir("categoria", c.categoria_id)}
            >
              {c.nome_categoria}
            </button>
          ))}
        </div>

        <div className="loja__colunas">
          <aside className="filtros" aria-label="Filtros">
            <h2>Filtros</h2>
            <hr />
            <fieldset className="filtros__grupo">
              <legend>Categoria</legend>
              {categorias.map((c) => (
                <label key={c.categoria_id} className="filtro-caixa">
                  <input
                    type="checkbox"
                    checked={escolhidas.includes(c.categoria_id)}
                    onChange={() => alternarCategoria(c.categoria_id)}
                  />
                  <span className="filtro-caixa__caixa" aria-hidden="true">✓</span>
                  <span className="filtro-caixa__nome">{c.nome_categoria}</span>
                  <span className="filtro-caixa__total">{c.total}</span>
                </label>
              ))}
              {!categorias.length && <span className="filtros__vazio">Sem categorias</span>}
            </fieldset>
            <hr />
            <fieldset className="filtros__grupo">
              <legend>Preço</legend>
              <input
                type="range"
                className="filtro-preco"
                min={0}
                max={maiorPreco || 1}
                value={Math.min(limite, maiorPreco || 1)}
                onChange={(e) => setPrecoMax(Number(e.target.value))}
                aria-label="Preço máximo"
                style={{ "--progresso": `${maiorPreco ? (Math.min(limite, maiorPreco) / maiorPreco) * 100 : 100}%` }}
              />
              <div className="filtro-preco__valores">
                <span>0 €</span>
                <span>até {Math.min(limite, maiorPreco)} €</span>
              </div>
            </fieldset>
            <hr />
            <fieldset className="filtros__grupo">
              <legend>Disponibilidade</legend>
              <label className="filtro-caixa">
                <input type="checkbox" checked={soComStock} onChange={(e) => setSoComStock(e.target.checked)} />
                <span className="filtro-caixa__caixa" aria-hidden="true">✓</span>
                <span className="filtro-caixa__nome">Só produtos com stock</span>
              </label>
            </fieldset>
          </aside>

          <section className="resultados" aria-live="polite">
            <div className="resultados__barra">
              <span>
                {catalogo.aCarregar
                  ? "A carregar produtos…"
                  : `A mostrar ${visiveis.length} de ${filtrados.length} produtos`}
              </span>
              <label className="ordenar">
                Ordenar por
                <select value={ordem} onChange={(e) => definir("ordem", e.target.value === "relevantes" ? "" : e.target.value)}>
                  {Object.entries(ORDENS).map(([id, [rotulo]]) => (
                    <option key={id} value={id}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {catalogo.erro && <p className="resultados__aviso">Não foi possível carregar o catálogo: {catalogo.erro}</p>}
            {!catalogo.aCarregar && !catalogo.erro && !filtrados.length && (
              <p className="resultados__aviso">Não há produtos com estes filtros.</p>
            )}

            <ul className="grelha-produtos">
              {visiveis.map((p) => (
                <CartaoProduto key={p.id} produto={p} />
              ))}
            </ul>

            {paginas > 1 && (
              <nav className="paginacao" aria-label="Páginas">
                <button type="button" disabled={atual === 1} onClick={() => definir("pagina", String(atual - 1))} aria-label="Página anterior">
                  ‹
                </button>
                {Array.from({ length: paginas }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={n === atual ? "paginacao--atual" : undefined}
                    aria-current={n === atual ? "page" : undefined}
                    onClick={() => definir("pagina", String(n))}
                  >
                    {n}
                  </button>
                ))}
                <button type="button" disabled={atual === paginas} onClick={() => definir("pagina", String(atual + 1))} aria-label="Página seguinte">
                  ›
                </button>
              </nav>
            )}
          </section>
        </div>
      </main>
      <SiteRodape />
    </div>
  );
}
