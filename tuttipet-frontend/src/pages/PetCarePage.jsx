import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { SiteCabecalho, SiteRodape } from "../components/Site";
import { useAuth } from "../auth/AuthContext";
import { useCarrinho } from "../carrinho/CarrinhoContext";
import { usePublico } from "../lib/usePublico";
import { euros } from "../lib/formatar";
import { comIva } from "../lib/precos";
import { CONTEUDO_PETCARE, tipoDoServico } from "./petcareConteudo";
import "./PetCarePage.css";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const DIAS_SEMANA = ["S", "T", "Q", "Q", "S", "S", "D"];
// Horário de serviço do backend: 8h-20h (BOOKING_OPEN_HOUR / BOOKING_CLOSE_HOUR)
const HORAS = [9, 10, 11, 12, 14, 15, 16, 17, 18];
const DURACOES = [1, 2, 3];
const MORADA_LOJA = "Na loja TuttiPet";



const mesmoDia = (a, b) => a && b && a.toDateString() === b.toDateString();
const hh = (h) => `${String(h).padStart(2, "0")}:00`;
const dataHoraIso = (dia, hora) => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora).toISOString();

/** Semanas do mês (segunda a domingo), com os dias dos meses vizinhos para completar */
function semanasDe(ano, mes) {
  const primeiro = new Date(ano, mes, 1);
  const inicio = new Date(ano, mes, 1 - ((primeiro.getDay() + 6) % 7));
  const semanas = [];
  for (let s = 0; s < 6; s++) {
    const semana = [];
    for (let d = 0; d < 7; d++) semana.push(new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + s * 7 + d));
    if (s === 5 && semana[0].getMonth() !== mes) break;
    semanas.push(semana);
  }
  return semanas;
}

function Calendario({ dia, setDia, hoje }) {
  const [vista, setVista] = useState({ ano: hoje.getFullYear(), mes: hoje.getMonth() });
  const mudarMes = (delta) => {
    const d = new Date(vista.ano, vista.mes + delta, 1);
    setVista({ ano: d.getFullYear(), mes: d.getMonth() });
  };
  const noPassado = vista.ano === hoje.getFullYear() && vista.mes === hoje.getMonth();

  return (
    <div className="calendario">
      <div className="calendario__mes">
        <button type="button" onClick={() => mudarMes(-1)} disabled={noPassado} aria-label="Mês anterior">
          ‹
        </button>
        <strong aria-live="polite">
          {MESES[vista.mes]} {vista.ano}
        </strong>
        <button type="button" onClick={() => mudarMes(1)} aria-label="Mês seguinte">
          ›
        </button>
      </div>
      <table>
        <thead>
          <tr>
            {DIAS_SEMANA.map((d, i) => (
              <th key={i} scope="col">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semanasDe(vista.ano, vista.mes).map((semana) => (
            <tr key={semana[0].toISOString()}>
              {semana.map((d) => {
                const passado = d < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
                const fora = d.getMonth() !== vista.mes;
                const classes = [
                  "calendario__dia",
                  fora || passado ? "calendario__dia--inativo" : "",
                  mesmoDia(d, hoje) ? "calendario__dia--hoje" : "",
                  mesmoDia(d, dia) ? "calendario__dia--escolhido" : "",
                ].join(" ");
                return (
                  <td key={d.toISOString()}>
                    <button
                      type="button"
                      className={classes}
                      disabled={passado || fora}
                      aria-pressed={mesmoDia(d, dia)}
                      aria-label={d.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long" })}
                      onClick={() => setDia(d)}
                    >
                      {d.getDate()}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CartaoMarcacao({ servicos, servico, setServicoId }) {
  const { user, eCliente, eEquipa, pedido } = useAuth();
  const { adicionarMarcacao } = useCarrinho();
  const navigate = useNavigate();
  const [hoje] = useState(() => new Date());

  const [animais, setAnimais] = useState([]);
  const [animalId, setAnimalId] = useState(null);
  const [duracao, setDuracao] = useState(1);
  const [local, setLocal] = useState("domicilio");
  const [morada, setMorada] = useState(() => [user?.Cliente?.morada, user?.Cliente?.cidade].filter(Boolean).join(", "));
  const [dia, setDia] = useState(null);
  const [hora, setHora] = useState(null);
  const [livres, setLivres] = useState({}); // { "dia|hora|duracao": true/false }
  const [erro, setErro] = useState("");
  const [alternativas, setAlternativas] = useState([]);
  const [aEnviar, setAEnviar] = useState(false);

  // Animais do cliente (para o passo 1)
  useEffect(() => {
    if (!eCliente) return;
    pedido("/api/client/animals")
      .then((lista) => {
        setAnimais(lista);
        setAnimalId((atual) => atual ?? lista[0]?.animal_id ?? null);
      })
      .catch(() => setAnimais([]));
  }, [eCliente, pedido]);

  const animal = animais.find((a) => a.animal_id === animalId);
  const chaveDia = dia ? `${dia.toDateString()}|${duracao}` : null;

  // Disponibilidade das horas do dia escolhido (pede ao backend hora a hora)
  useEffect(() => {
    if (!eCliente || !dia) return;
    let ativo = true;
    Promise.all(
      HORAS.map((h) =>
        pedido(`/api/bookings/availability?data_hora=${encodeURIComponent(dataHoraIso(dia, h))}&duracao_horas=${duracao}`)
          .then((r) => [h, r.disponivel])
          .catch(() => [h, false])
      )
    ).then((res) => ativo && setLivres((atual) => ({ ...atual, [`${dia.toDateString()}|${duracao}`]: Object.fromEntries(res) })));
    return () => {
      ativo = false;
    };
  }, [eCliente, dia, duracao, pedido]);

  const horasLivres = chaveDia ? livres[chaveDia] : null;

  async function adicionar() {
    setErro("");
    setAlternativas([]);
    if (!servico || !dia || hora == null) return setErro("Escolha o serviço, o dia e a hora.");
    const moradaServico = local === "loja" ? MORADA_LOJA : morada.trim();
    if (!moradaServico) return setErro("Indique a morada onde vamos prestar o serviço.");

    setAEnviar(true);
    try {
      const m = await pedido("/api/bookings", {
        method: "POST",
        body: {
          servico_id: servico.id,
          data_hora: dataHoraIso(dia, hora),
          duracao_horas: duracao,
          morada_servico: moradaServico,
          animal_id: animal?.animal_id,
        },
      });
      adicionarMarcacao({
        marcacao_id: m.marcacao_id,
        servico: servico.nome,
        data_hora: m.data_hora,
        duracao_horas: m.duracao_horas,
        morada_servico: m.morada_servico,
        local,
        funcionario: m.Funcionario?.nome ?? null,
        animal: animal ? { nome: animal.nome, especie: animal.especie } : null,
        preco: m.preco_total,
        preco_com_iva: comIva(m.preco_total),
        expira_em: m.expira_em,
      });
      navigate("/carrinho");
    } catch (e) {
      setErro(e.message);
      setAlternativas(e.detalhes?.detalhes?.alternativas ?? []);
      setAEnviar(false);
    }
  }

  const preco = servico ? comIva(servico.preco * duracao) : 0;

  return (
    <aside className="marcacao" aria-label="Marcar serviço">
      <h2>Marcar serviço</h2>

      <fieldset className="marcacao__bloco">
        <legend>1 · Animal</legend>
        {eCliente ? (
          <div className="opcoes-chip">
            {animais.map((a) => (
              <button
                key={a.animal_id}
                type="button"
                className={a.animal_id === animalId ? "chip chip--ativo" : "chip"}
                aria-pressed={a.animal_id === animalId}
                onClick={() => setAnimalId(a.animal_id)}
              >
                {a.nome} ({a.especie.toLowerCase()})
              </button>
            ))}
            <Link to="/conta" className="chip">
              + Novo
            </Link>
          </div>
        ) : (
          <p className="marcacao__nota">Os seus animais aparecem aqui depois de iniciar sessão.</p>
        )}
      </fieldset>

      <fieldset className="marcacao__bloco">
        <legend>2 · Serviço</legend>
        <div className="opcoes-lista">
          {servicos.map((s) => (
            <label key={s.id} className={s.id === servico?.id ? "opcao-radio opcao-radio--ativa" : "opcao-radio"}>
              <input type="radio" name="servico" checked={s.id === servico?.id} onChange={() => setServicoId(s.id)} />
              <span className="opcao-radio__radio" aria-hidden="true" />
              <span className="opcao-radio__nome">{s.nome}</span>
              <span className="opcao-radio__preco">{euros(s.preco_com_iva)}/h</span>
            </label>
          ))}
          {!servicos.length && <p className="marcacao__nota">Sem serviços disponíveis.</p>}
        </div>
        <div className="opcoes-chip" role="group" aria-label="Duração">
          {DURACOES.map((h) => (
            <button
              key={h}
              type="button"
              className={h === duracao ? "chip chip--ativo" : "chip"}
              aria-pressed={h === duracao}
              onClick={() => {
                setDuracao(h);
                setHora(null);
              }}
            >
              {h} h
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="marcacao__bloco">
        <legend>3 · Local</legend>
        <div className="opcoes-chip">
          {[
            ["domicilio", "Ao domicílio"],
            ["loja", "Na loja"],
          ].map(([id, rotulo]) => (
            <button key={id} type="button" className={local === id ? "chip chip--ativo" : "chip"} aria-pressed={local === id} onClick={() => setLocal(id)}>
              {rotulo}
            </button>
          ))}
        </div>
        {local === "domicilio" && (
          <input
            className="marcacao__morada"
            value={morada}
            onChange={(e) => setMorada(e.target.value)}
            placeholder="Morada do serviço"
            aria-label="Morada do serviço"
          />
        )}
      </fieldset>

      <fieldset className="marcacao__bloco">
        <legend>4 · Data</legend>
        <Calendario
          dia={dia}
          hoje={hoje}
          setDia={(d) => {
            setDia(d);
            setHora(null);
          }}
        />
      </fieldset>

      <fieldset className="marcacao__bloco">
        <legend>5 · Hora</legend>
        {dia ? (
          <div className="opcoes-chip">
            {HORAS.map((h) => {
              const ocupada = horasLivres && horasLivres[h] === false;
              return (
                <button
                  key={h}
                  type="button"
                  className={hora === h ? "chip chip--ativo" : ocupada ? "chip chip--ocupado" : "chip"}
                  aria-pressed={hora === h}
                  disabled={ocupada}
                  title={ocupada ? "Sem profissionais livres" : undefined}
                  onClick={() => setHora(h)}
                >
                  {hh(h)}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="marcacao__nota">Escolha primeiro o dia.</p>
        )}
      </fieldset>

      <fieldset className="marcacao__bloco">
        <legend>6 · Profissional</legend>
        <div className="opcao-radio opcao-radio--ativa">
          <span className="opcao-radio__radio" aria-hidden="true" />
          <span className="opcao-radio__nome">Atribuir automaticamente o primeiro disponível</span>
        </div>
      </fieldset>

      <hr />
      <div className="marcacao__resumo">
        <strong>
          {servico?.nome ?? "Serviço"}
          {animal ? ` · ${animal.nome}` : ""}
          {dia && hora != null ? ` · ${dia.getDate()} ${MESES[dia.getMonth()].slice(0, 3).toLowerCase()}, ${hh(hora)}` : ""}
        </strong>
        <span>{euros(preco)}</span>
      </div>

      {erro && (
        <div className="marcacao__erro" role="alert">
          <span>{erro}</span>
          {alternativas.length > 0 && (
            <>
              <span>Horários livres próximos:</span>
              <div className="opcoes-chip">
                {alternativas.slice(0, 4).map((a) => {
                  const d = new Date(a.data_hora ?? a);
                  return (
                    <button
                      key={d.toISOString()}
                      type="button"
                      className="chip"
                      onClick={() => {
                        setDia(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
                        setHora(d.getHours());
                        setErro("");
                        setAlternativas([]);
                      }}
                    >
                      {d.toLocaleString("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {eCliente ? (
        <button type="button" className="botao botao--laranja botao--largo" onClick={adicionar} disabled={aEnviar}>
          {aEnviar ? "A reservar o horário…" : "Adicionar ao carrinho"}
        </button>
      ) : eEquipa ? (
        <p className="marcacao__nota">As marcações são feitas por clientes. A equipa vê-as na área de gestão.</p>
      ) : (
        <Link to="/entrar" state={{ de: "/petcare" }} className="botao botao--laranja botao--largo">
          Iniciar sessão para marcar
        </Link>
      )}
      <p className="marcacao__nota">
        O horário fica reservado enquanto conclui o pagamento. Pode juntar produtos da PetShop no mesmo pagamento.
      </p>
    </aside>
  );
}

export default function PetCarePage() {
  const catalogo = usePublico("/api/catalog?tipo=servico");
  const servicos = useMemo(() => catalogo.dados?.itens ?? [], [catalogo.dados]);
  const [params] = useSearchParams();
  const tipoUrl = CONTEUDO_PETCARE[params.get("tipo")] ? params.get("tipo") : null;
  const [servicoId, setServicoId] = useState(null);

  // Serviço escolhido; ao vir da página inicial (?tipo=), começa num serviço desse tipo
  const servico =
    servicos.find((s) => s.id === servicoId) ??
    (tipoUrl && servicos.find((s) => tipoDoServico(s) === tipoUrl)) ??
    servicos[0];
  // Página do Figma a mostrar: a do serviço escolhido (ou a pedida no endereço)
  const tipo = (servicoId ? tipoDoServico(servico) : tipoUrl ?? tipoDoServico(servico)) ?? "petsitting";
  const c = CONTEUDO_PETCARE[tipo];
  const doTipo = servicos.filter((s) => tipoDoServico(s) === tipo);

  return (
    <div className="site petcare-pagina">
      <SiteCabecalho />
      <main className="petcare-p">
        <div className="petcare-p__conteudo">
          <nav className="migalhas" aria-label="Caminho">
            <Link to="/">Início</Link>
            <span aria-hidden="true">›</span>
            <Link to="/petcare">PetCare</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{c.titulo}</span>
          </nav>
          <h1>{c.titulo}</h1>
          <p className="petcare-p__sub">{c.sub}</p>
          <ul className="petcare-p__tags">
            {c.tags.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <img src={c.foto} alt="" className="petcare-p__foto" />
          <p>{c.texto}</p>

          <h2>O que inclui</h2>
          <ul className="petcare-p__inclui">
            {c.inclui.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>

          <h2>Preços</h2>
          {catalogo.erro && <p className="petcare-p__aviso">Não foi possível carregar os serviços: {catalogo.erro}</p>}
          {!catalogo.aCarregar && !catalogo.erro && !doTipo.length ? (
            <p className="petcare-p__aviso">Este serviço ainda não está disponível para marcação online. Brevemente!</p>
          ) : (
            <table className="petcare-p__precos">
              <tbody>
                {doTipo.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">{s.nome}</th>
                    <td>por hora</td>
                    <td>{euros(s.preco_com_iva)}/h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="petcare-p__nota">{c.nota} Preços com IVA incluído.</p>

          <h2>Perguntas frequentes</h2>
          <ul className="petcare-p__faq">
            {c.perguntas.map(([p, r]) => (
              <li key={p}>
                <strong>{p}</strong>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>

        <CartaoMarcacao servicos={servicos} servico={servico} setServicoId={setServicoId} />
      </main>
      <SiteRodape />
    </div>
  );
}
