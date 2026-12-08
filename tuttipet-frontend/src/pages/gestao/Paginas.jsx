import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { temNivel } from "../../auth/perfis";
import { useDados } from "../../lib/useDados";
import { compraEntregue, dataCurta, dataHora, diaMes, estadoMarcacao, euros, normalizar } from "../../lib/formatar";
import { EstadoCarregamento, Etiqueta, Painel } from "../../components/Blocos";
import { Indicador, TituloGestao } from "./GestaoLayout";
import GraficoBarras from "./GraficoBarras";

/** Últimos 14 dias, com 0 nos dias sem vendas, para o gráfico do painel. */
function ultimosDias(porDia = [], n = 14) {
  const total = Object.fromEntries(porDia.map((d) => [d.data, d.total]));
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { nome: diaMes(iso + "T12:00:00"), total: Math.round((total[iso] ?? 0) * 100) / 100 };
  });
}

/* ------------------------------ Painel ------------------------------ */

export function PainelGestao() {
  const { role } = useAuth();
  const gestor = temNivel(role, "gestor");
  return (
    <>
      <TituloGestao
        titulo="Painel"
        descricao={gestor ? "Resumo dos últimos 30 dias." : "As suas marcações dos próximos 7 dias."}
      />
      {gestor && <ResumoGestor />}
      <Painel titulo={gestor ? "Agenda dos próximos dias" : "A minha agenda"}>
        <Agenda caminho={gestor ? "/api/manager/bookings?estado=confirmada" : "/api/staff/schedule"} limite={6} />
      </Painel>
    </>
  );
}

function ResumoGestor() {
  const { dados, erro, aCarregar } = useDados("/api/manager/dashboard");
  if (aCarregar || erro) return <EstadoCarregamento aCarregar={aCarregar} erro={erro} />;
  const f = dados.faturas_por_estado;
  return (
    <>
      <div className="indicadores-g">
        <Indicador
          titulo="Vendas"
          valor={euros(dados.vendas.total)}
          nota={`${dados.vendas.numero_faturas} faturas pagas`}
        />
        <Indicador
          titulo="Ocupação da agenda"
          valor={`${dados.taxa_ocupacao.toLocaleString("pt-PT")}%`}
          nota="Horas marcadas / disponíveis"
          cor="verde"
        />
        <Indicador
          titulo="Alertas de stock"
          valor={dados.alertas_stock}
          nota={<Link to="/gestao/stock">Ver stock</Link>}
          cor={dados.alertas_stock ? "laranja" : undefined}
        />
        <Indicador
          titulo="Faturas por emitir"
          valor={f.por_emitir + f.com_erro}
          nota={f.com_erro ? `${f.com_erro} com erro no Moloni` : "Moloni em dia"}
          cor={f.com_erro ? "vermelho" : undefined}
        />
      </div>
      <Painel
        titulo="Vendas por dia · últimos 14 dias"
        rodape="Faturas pagas (com IVA). Passe o rato por cima de uma barra para ver o valor."
      >
        {dados.vendas.por_dia.length ? (
          <GraficoBarras
            barras={ultimosDias(dados.vendas.por_dia)}
            formatar={euros}
            compacto
            descricao="Vendas por dia nos últimos 14 dias"
          />
        ) : (
          <p className="painel__vazio">Sem vendas pagas neste período.</p>
        )}
      </Painel>
      <div className="gestao__duplo">
        <Painel titulo="Produtos mais vendidos">
          <Ranking lista={dados.produtos_mais_vendidos} unidade="un." />
        </Painel>
        <Painel titulo="Serviços mais requisitados">
          <Ranking lista={dados.servicos_mais_requisitados} unidade="marcações" />
        </Painel>
      </div>
    </>
  );
}

function Ranking({ lista, unidade }) {
  if (!lista.length) return <p className="painel__vazio">Sem dados neste período.</p>;
  return (
    <ol className="linhas">
      {lista.map((x) => (
        <li key={x.nome}>
          <div className="linha">
            <strong className="linha__texto">{x.nome}</strong>
            <span className="linha__nota">
              {x.total} {unidade}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------ Marcações ------------------------------ */

const ESTADOS_FILTRO = [
  ["", "Todas"],
  ["confirmada", "Confirmadas"],
  ["em_curso", "Em curso"],
  ["pendente_pagamento", "Por pagar"],
  ["concluida", "Concluídas"],
];

export function MarcacoesGestao() {
  const { role } = useAuth();
  const gestor = temNivel(role, "gestor");
  const [estado, setEstado] = useState("");
  // O funcionário só vê a sua agenda; o gestor vê todas as marcações
  const caminho = gestor ? `/api/manager/bookings${estado ? `?estado=${estado}` : ""}` : "/api/staff/schedule";
  return (
    <>
      <TituloGestao
        titulo="Marcações"
        descricao={gestor ? "Todas as marcações dos próximos 14 dias." : "As marcações que lhe estão atribuídas."}
      />
      <Painel>
        {gestor && (
          <div className="filtros-g" role="group" aria-label="Filtrar por estado">
            {ESTADOS_FILTRO.map(([id, rotulo]) => (
              <button
                key={id}
                type="button"
                aria-pressed={estado === id}
                className={`botao-g botao-g--pequeno ${estado === id ? "botao-g--verde" : "botao-g--contorno"}`}
                onClick={() => setEstado(id)}
              >
                {rotulo}
              </button>
            ))}
          </div>
        )}
        <Agenda key={caminho} caminho={caminho} comAcoes />
      </Painel>
    </>
  );
}

// Transições permitidas no backend (PATCH /api/bookings/:id/status)
const PROXIMO = { confirmada: ["em_curso", "Iniciar"], em_curso: ["concluida", "Concluir"] };

function Agenda({ caminho, limite, comAcoes = false }) {
  const { pedido } = useAuth();
  const { dados, erro, aCarregar, recarregar } = useDados(caminho);
  const [aMudar, setAMudar] = useState(null);
  const [erroAcao, setErroAcao] = useState("");
  const lista = limite ? (dados ?? []).slice(0, limite) : (dados ?? []);

  async function avancar(m) {
    setAMudar(m.marcacao_id);
    setErroAcao("");
    try {
      await pedido(`/api/bookings/${m.marcacao_id}/status`, {
        method: "PATCH",
        body: { estado: PROXIMO[m.estado][0] },
      });
      recarregar();
    } catch (e) {
      setErroAcao(e.message);
    } finally {
      setAMudar(null);
    }
  }

  return (
    <EstadoCarregamento
      aCarregar={aCarregar}
      erro={erro}
      vazio={!lista.length}
      mensagemVazio="Sem marcações neste período."
    >
      {erroAcao && <p className="painel__vazio painel__vazio--erro">{erroAcao}</p>}
      <ul className="linhas">
        {lista.map((m) => {
          const { texto, cor } = estadoMarcacao(m.estado);
          return (
            <li key={m.marcacao_id}>
              <div className="linha">
                <span className="linha__texto">
                  <strong>
                    {m.Servico?.descricao ?? "Serviço"} · {m.Cliente?.nome ?? "Cliente"}
                  </strong>
                  <span>
                    {[
                      dataCurta(m.data_hora, { hora: true }),
                      m.morada_servico ? `ao domicílio (${m.morada_servico})` : "ao domicílio",
                      m.Funcionario?.nome,
                      m.Cliente?.telemovel,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="linha__direita">
                  <Etiqueta cor={cor}>{texto}</Etiqueta>
                  {comAcoes && PROXIMO[m.estado] && (
                    <button
                      type="button"
                      className="botao-g botao-g--contorno botao-g--pequeno"
                      onClick={() => avancar(m)}
                      disabled={aMudar === m.marcacao_id}
                    >
                      {PROXIMO[m.estado][1]}
                    </button>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </EstadoCarregamento>
  );
}

/* ------------------------------ Fornecedores ------------------------------ */

export function Fornecedores() {
  const { pedido } = useAuth();
  const [params] = useSearchParams();
  const pesquisa = normalizar(params.get("q") ?? "");
  const compras = useDados("/api/manager/purchases");
  const stock = useDados("/api/manager/stock");
  const [aReceber, setAReceber] = useState(null);
  const [erro, setErro] = useState("");

  // Armazéns conhecidos a partir do stock (não há endpoint próprio)
  const armazens = [
    ...new Map((stock.dados ?? []).flatMap((p) => p.armazens).map((a) => [a.armazem_id, a.nome_armazem])).entries(),
  ];
  const [armazem, setArmazem] = useState("");
  const armazemEscolhido = armazem || armazens[0]?.[0] || "";

  const lista = (compras.dados ?? []).filter(
    (c) =>
      !pesquisa ||
      [c.Produto?.nome, c.Produto?.referencia, c.Fornecedor?.nome].some((t) => normalizar(t ?? "").includes(pesquisa)),
  );

  async function receber(c) {
    setAReceber(c.pedido_id);
    setErro("");
    try {
      await pedido(`/api/manager/purchases/${c.pedido_id}/receive`, {
        method: "PATCH",
        body: { armazem_id: armazemEscolhido },
      });
      compras.recarregar();
      stock.recarregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setAReceber(null);
    }
  }

  return (
    <>
      <TituloGestao titulo="Fornecedores e pedidos" descricao="Pedidos de compra enviados aos fornecedores." />
      <Painel>
        {armazens.length > 0 && (
          <label className="campo-g">
            Dar entrada no armazém
            <select value={armazemEscolhido} onChange={(e) => setArmazem(e.target.value)}>
              {armazens.map(([id, nome]) => (
                <option key={id} value={id}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
        )}
        {erro && <p className="painel__vazio painel__vazio--erro">{erro}</p>}
        <EstadoCarregamento {...compras} vazio={!lista.length} mensagemVazio="Sem pedidos.">
          <ul className="linhas">
            {lista.map((c) => (
              <li key={c.pedido_id}>
                <div className="linha">
                  <span className="linha__texto">
                    <strong>
                      {c.Produto?.nome ?? "Produto"} · {c.quantidade_pedida} un.
                    </strong>
                    <span>
                      {[
                        c.Fornecedor?.nome,
                        c.Fornecedor?.email,
                        `pedido a ${diaMes(c.data_pedido)}`,
                        c.data_rececao && `entregue a ${diaMes(c.data_rececao)}`,
                        c.Armazem?.nome_armazem,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="linha__direita">
                    <Etiqueta cor={compraEntregue(c.estado) ? "verde" : "laranja"}>
                      {compraEntregue(c.estado) ? "Entregue" : "Enviado"}
                    </Etiqueta>
                    {c.estado === "pendente" && (
                      <button
                        type="button"
                        className="botao-g botao-g--contorno botao-g--pequeno"
                        onClick={() => receber(c)}
                        disabled={!armazemEscolhido || aReceber === c.pedido_id}
                      >
                        {aReceber === c.pedido_id ? "A registar…" : "Marcar entregue"}
                      </button>
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </EstadoCarregamento>
      </Painel>
    </>
  );
}

/* ------------------------------ Integrações (admin) ------------------------------ */

export function Integracoes() {
  const { pedido } = useAuth();
  const { dados, erro, aCarregar, recarregar } = useDados("/api/admin/logs?estado=erro&limit=100");
  const [aRepetir, setARepetir] = useState(null);
  const [aviso, setAviso] = useState(null);

  async function repetir(log) {
    setARepetir(log.log_id);
    setAviso(null);
    try {
      const r = await pedido(`/api/admin/retry/${log.log_id}`, { method: "POST" });
      setAviso({ tipo: "ok", texto: r.mensagem ?? "Operação reprocessada." });
      recarregar();
    } catch (e) {
      setAviso({ tipo: "erro", texto: e.message });
    } finally {
      setARepetir(null);
    }
  }

  return (
    <>
      <TituloGestao titulo="Erros de integração" descricao="Operações com o Moloni, SAP e n8n que falharam." />
      {aviso && (
        <p className={`aviso-g aviso-g--${aviso.tipo}`} role="status">
          {aviso.texto}
        </p>
      )}
      <Painel>
        <EstadoCarregamento
          aCarregar={aCarregar}
          erro={erro}
          vazio={!dados?.length}
          mensagemVazio="Sem erros por resolver."
        >
          <ul className="linhas">
            {(dados ?? []).map((l) => (
              <li key={l.log_id}>
                <div className="linha">
                  <span className="linha__texto">
                    <strong>
                      {l.sistema} · {l.operacao}
                    </strong>
                    <span>
                      {dataHora(l.criado_em)}
                      {l.mensagem_erro && ` · ${l.mensagem_erro}`}
                    </span>
                  </span>
                  <span className="linha__direita">
                    <Etiqueta cor="vermelho">Erro</Etiqueta>
                    <button
                      type="button"
                      className="botao-g botao-g--contorno botao-g--pequeno"
                      onClick={() => repetir(l)}
                      disabled={aRepetir === l.log_id}
                    >
                      {aRepetir === l.log_id ? "A repetir…" : "Repetir"}
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </EstadoCarregamento>
      </Painel>
    </>
  );
}
