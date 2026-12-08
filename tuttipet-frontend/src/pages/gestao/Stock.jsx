import { Fragment, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { temNivel } from "../../auth/perfis";
import { useDados } from "../../lib/useDados";
import { compraEntregue, diaMes, normalizar } from "../../lib/formatar";
import { EstadoCarregamento, Etiqueta, Painel } from "../../components/Blocos";
import { Indicador, TituloGestao } from "./GestaoLayout";
import NovoPedido from "./NovoPedido";

const FILTROS = [
  ["todos", "Todos"],
  ["abaixo", "Abaixo do mínimo"],
  ["rutura", "Em rutura"],
];

function estadoDe(p) {
  if (p.stock_total <= 0) return "rutura";
  if (p.alerta) return "baixo";
  return "ok";
}

const ETIQUETA = {
  rutura: ["Rutura", "vermelho"],
  baixo: ["Baixo", "laranja"],
  ok: ["OK", "verde"],
};

const seteDiasAtras = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

export default function Stock() {
  const { role, pedido } = useAuth();
  const [params] = useSearchParams();
  const pesquisa = normalizar(params.get("q") ?? "");

  const stock = useDados("/api/manager/stock");
  const compras = useDados("/api/manager/purchases");
  const vendas = useDados(`/api/manager/dashboard?de=${seteDiasAtras}`);

  const [filtro, setFiltro] = useState("todos");
  const [aberto, setAberto] = useState(null); // produto com o detalhe por armazém aberto
  const [aEncomendar, setAEncomendar] = useState(null);
  const [aviso, setAviso] = useState(null); // { tipo: "ok" | "erro", texto }
  const [novoPedido, setNovoPedido] = useState(false);

  const produtos = stock.dados ?? [];
  const emAlerta = produtos.filter((p) => p.alerta);
  const emRutura = produtos.filter((p) => p.stock_total <= 0);
  const pendentes = (compras.dados ?? []).filter((c) => c.estado === "pendente");

  const visiveis = produtos
    .filter((p) => (filtro === "abaixo" ? p.alerta : filtro === "rutura" ? p.stock_total <= 0 : true))
    .filter(
      (p) =>
        !pesquisa || [p.nome, p.referencia, p.fornecedor?.nome].some((t) => normalizar(t ?? "").includes(pesquisa)),
    )
    // Primeiro os que precisam de atenção
    .sort((a, b) => ["rutura", "baixo", "ok"].indexOf(estadoDe(a)) - ["rutura", "baixo", "ok"].indexOf(estadoDe(b)));

  function atualizar() {
    stock.recarregar();
    compras.recarregar();
  }

  async function encomendar(p) {
    setAEncomendar(p.id_produto);
    setAviso(null);
    try {
      const quantidade = p.sugestao_encomenda || p.stock_minimo || 1;
      await pedido("/api/manager/purchases", { method: "POST", body: { id_produto: p.id_produto, quantidade } });
      setAviso({
        tipo: "ok",
        texto: `Pedido de ${quantidade} un. de "${p.nome}" enviado a ${p.fornecedor?.nome ?? "fornecedor"}.`,
      });
      atualizar();
    } catch (e) {
      setAviso({ tipo: "erro", texto: e.message });
    } finally {
      setAEncomendar(null);
    }
  }

  // Encomenda todos os produtos em alerta que ainda não têm pedido pendente
  async function encomendarEmFalta() {
    const porPedir = emAlerta.filter((p) => !p.ja_encomendado && p.fornecedor);
    if (!porPedir.length) {
      setAviso({ tipo: "ok", texto: "Todos os produtos em alerta já têm pedido pendente." });
      return;
    }
    setAEncomendar("todos");
    setAviso(null);
    const resultados = await Promise.allSettled(
      porPedir.map((p) =>
        pedido("/api/manager/purchases", {
          method: "POST",
          body: { id_produto: p.id_produto, quantidade: p.sugestao_encomenda || p.stock_minimo || 1 },
        }),
      ),
    );
    const falhas = resultados.filter((r) => r.status === "rejected").length;
    setAviso(
      falhas
        ? { tipo: "erro", texto: `${porPedir.length - falhas} pedidos enviados, ${falhas} falharam.` }
        : { tipo: "ok", texto: `${porPedir.length} pedidos enviados aos fornecedores.` },
    );
    setAEncomendar(null);
    atualizar();
  }

  async function importarSap() {
    setAviso(null);
    try {
      await pedido("/api/admin/sync-catalog", { method: "POST" });
      setAviso({ tipo: "ok", texto: "Importação do catálogo SAP iniciada. Os produtos aparecem daqui a pouco." });
    } catch (e) {
      setAviso({ tipo: "erro", texto: e.message });
    }
  }

  const categorias = vendas.dados?.vendas_por_categoria ?? [];

  return (
    <>
      <TituloGestao
        titulo="Gestão de stock"
        descricao="Stock físico de todos os armazéns e pedidos aos fornecedores."
        acoes={
          <>
            {/* A importação do SAP é uma operação de administrador no backend */}
            {temNivel(role, "admin") && (
              <button type="button" className="botao-g botao-g--contorno" onClick={importarSap}>
                Importar produtos (SAP)
              </button>
            )}
            <button type="button" className="botao-g botao-g--laranja" onClick={() => setNovoPedido(true)}>
              Novo pedido a fornecedor
            </button>
          </>
        }
      />

      {aviso && (
        <p className={`aviso-g aviso-g--${aviso.tipo}`} role="status">
          {aviso.texto}
        </p>
      )}

      {emAlerta.length > 0 && (
        <div className="alerta-stock">
          <div>
            <strong>
              {emAlerta.length} {emAlerta.length === 1 ? "produto atingiu" : "produtos atingiram"} o stock mínimo
            </strong>
            <span>
              Encomende ao fornecedor de cada produto. Os que já têm pedido pendente não são pedidos outra vez.
            </span>
          </div>
          <button
            type="button"
            className="botao-g botao-g--verde botao-g--pequeno"
            onClick={encomendarEmFalta}
            disabled={aEncomendar === "todos"}
          >
            {aEncomendar === "todos" ? "A encomendar…" : "Encomendar em falta"}
          </button>
        </div>
      )}

      <div className="indicadores-g">
        <Indicador titulo="Produtos ativos" valor={stock.dados ? produtos.length : "—"} nota="No catálogo" />
        <Indicador
          titulo="Abaixo do mínimo"
          valor={stock.dados ? emAlerta.length : "—"}
          nota="Stock igual ou inferior ao mínimo"
          cor="laranja"
        />
        <Indicador
          titulo="Em rutura"
          valor={stock.dados ? emRutura.length : "—"}
          nota="Indisponível na loja online"
          cor="vermelho"
        />
        <Indicador
          titulo="Pedidos em curso"
          valor={compras.dados ? pendentes.length : "—"}
          nota="A aguardar entrega"
          cor="verde"
        />
      </div>

      <section className="painel tabela-stock">
        <div className="tabela-stock__topo">
          <h2 className="painel__titulo">Inventário por produto</h2>
          <div className="filtros-g" role="group" aria-label="Filtrar produtos">
            {FILTROS.map(([id, rotulo]) => (
              <button
                key={id}
                type="button"
                aria-pressed={filtro === id}
                className={`botao-g botao-g--pequeno ${filtro === id ? "botao-g--verde" : "botao-g--contorno"}`}
                onClick={() => setFiltro(id)}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>

        <EstadoCarregamento
          {...stock}
          vazio={!visiveis.length}
          mensagemVazio={pesquisa ? "Nenhum produto corresponde à pesquisa." : "Sem produtos neste filtro."}
        >
          <div className="tabela-stock__rolar">
            <table className="tabela-g">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th className="col-categoria">Categoria</th>
                  <th className="col-num">Stock</th>
                  <th className="col-num">Mínimo</th>
                  <th className="col-estado">Estado</th>
                  <th className="col-fornecedor">Fornecedor</th>
                  <th className="col-acao">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((p) => {
                  const estado = estadoDe(p);
                  const [texto, cor] = ETIQUETA[estado];
                  return (
                    <Fragment key={p.id_produto}>
                      <tr>
                        <td>
                          <strong className="tabela-g__produto">{p.nome}</strong>
                          <span className="tabela-g__ref">Ref. {p.referencia ?? "—"}</span>
                        </td>
                        <td>{p.categoria ?? "—"}</td>
                        <td className={`tabela-g__stock tabela-g__stock--${estado}`}>{p.stock_total}</td>
                        <td className="tabela-g__min">{p.stock_minimo}</td>
                        <td>
                          <Etiqueta cor={cor}>{texto}</Etiqueta>
                        </td>
                        <td className="tabela-g__fornecedor">{p.fornecedor?.nome ?? "—"}</td>
                        <td>
                          {estado !== "ok" && !p.ja_encomendado ? (
                            <button
                              type="button"
                              className="botao-g botao-g--contorno botao-g--pequeno"
                              onClick={() => encomendar(p)}
                              disabled={aEncomendar === p.id_produto || !p.fornecedor}
                              title={p.fornecedor ? undefined : "Produto sem fornecedor associado"}
                            >
                              {aEncomendar === p.id_produto ? "A enviar…" : "Encomendar"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="link-g"
                              aria-expanded={aberto === p.id_produto}
                              onClick={() => setAberto(aberto === p.id_produto ? null : p.id_produto)}
                            >
                              {p.ja_encomendado ? `${p.ja_encomendado} un. pedidas` : "Ver detalhe"}
                            </button>
                          )}
                        </td>
                      </tr>
                      {aberto === p.id_produto && (
                        <tr className="tabela-g__detalhe">
                          <td colSpan={7}>
                            <strong>Stock por armazém:</strong>{" "}
                            {p.armazens.length
                              ? p.armazens.map((a) => `${a.nome_armazem}: ${a.quantidade} un.`).join(" · ")
                              : "sem registos de stock"}
                            {p.fornecedor?.email && <> · Fornecedor: {p.fornecedor.email}</>}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </EstadoCarregamento>
      </section>

      <div className="gestao__duplo">
        <Painel titulo="Pedidos a fornecedores">
          <EstadoCarregamento {...compras} vazio={!compras.dados?.length} mensagemVazio="Ainda não há pedidos.">
            <ul className="linhas">
              {(compras.dados ?? []).slice(0, 4).map((c) => (
                <li key={c.pedido_id}>
                  <div className="linha">
                    <span className="linha__texto">
                      <strong>
                        {c.Produto?.nome ?? "Produto"} · {c.Fornecedor?.nome ?? "Fornecedor"}
                      </strong>
                      <span>
                        {c.quantidade_pedida} un. ·{" "}
                        {compraEntregue(c.estado) && c.data_rececao
                          ? `entregue a ${diaMes(c.data_rececao)}`
                          : `pedido a ${diaMes(c.data_pedido)}`}
                      </span>
                    </span>
                    <Etiqueta cor={compraEntregue(c.estado) ? "verde" : "laranja"}>
                      {compraEntregue(c.estado) ? "Entregue" : "Enviado"}
                    </Etiqueta>
                  </div>
                </li>
              ))}
            </ul>
          </EstadoCarregamento>
        </Painel>

        <Painel titulo="Vendas por categoria · últimos 7 dias">
          <EstadoCarregamento {...vendas} vazio={!categorias.length} mensagemVazio="Sem vendas nos últimos 7 dias.">
            <GraficoCategorias categorias={categorias} />
          </EstadoCarregamento>
        </Painel>
      </div>

      {novoPedido && (
        <NovoPedido
          produtos={produtos}
          onFechar={() => setNovoPedido(false)}
          onCriado={(texto) => {
            setNovoPedido(false);
            setAviso({ tipo: "ok", texto });
            atualizar();
          }}
        />
      )}
    </>
  );
}

/** Barras verticais como no mockup: a categoria que mais vende em destaque, as outras em verde claro. */
function GraficoCategorias({ categorias }) {
  const maximo = Math.max(...categorias.map((c) => c.total), 1);
  const resumo = categorias.map((c) => `${c.nome}: ${c.total} unidades`).join(", ");
  return (
    <div className="grafico-g" role="img" aria-label={`Unidades vendidas por categoria. ${resumo}`}>
      {categorias.map((c, i) => (
        <div key={c.nome} className="grafico-g__barra" title={`${c.nome}: ${c.total} unidades vendidas`}>
          <span className="grafico-g__valor">{c.total}</span>
          <span
            className={`grafico-g__coluna ${i === 0 ? "grafico-g__coluna--destaque" : ""}`}
            style={{ height: `${Math.max(4, (c.total / maximo) * 135.2)}px` }}
          />
          <span className="grafico-g__nome">{c.nome}</span>
        </div>
      ))}
    </div>
  );
}
