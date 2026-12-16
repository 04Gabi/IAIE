import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useDados } from "../../lib/useDados";
import { diaMes, idade, marcacaoCancelada } from "../../lib/formatar";
import { EstadoCarregamento, LinhaEncomenda, LinhaMarcacao, Painel, TituloConta } from "./partes";
import { produtosDe, separarMarcacoes } from "../../lib/historico";
import FormularioAnimal from "./FormularioAnimal";
import fotoCao from "../../assets/conta/foto-cao.png";
import fotoGato from "../../assets/conta/foto-gato.png";
import { emojiDe } from "../../lib/animais";

// Fotografias do Figma: só para os animais pré-definidos (os dos dados de teste,
// ids 7e570000-…, e os do mockup: Bolinhas e Mia/Mio) que ainda não têm foto própria.
// Os outros animais mostram o emoji da espécie.
const FOTO = { Cão: fotoCao, Gato: fotoGato };
const NOMES_FIGMA = ["bolinhas", "mia", "mio"];
const eDeTeste = (a) =>
  String(a.animal_id).startsWith("7e570000-") || NOMES_FIGMA.includes(String(a.nome).trim().toLowerCase());

export default function MeusAnimais() {
  const { historico } = useOutletContext();
  const animais = useDados("/api/client/animals");
  // null = fechado · {} = novo animal · {animal} = editar
  const [aEditar, setAEditar] = useState(null);

  const proximas = separarMarcacoes(historico.dados?.marcacoes)
    .futuras.filter((m) => !marcacaoCancelada(m.estado))
    .slice(0, 3);
  const encomendas = (historico.dados?.faturas ?? []).filter((f) => produtosDe(f).length).slice(0, 3);

  return (
    <>
      <TituloConta
        titulo="Os meus animais"
        descricao="Associe os seus animais à conta para marcar serviços mais depressa."
        acao={
          <button type="button" className="botao botao--laranja botao--medio" onClick={() => setAEditar({})}>
            Adicionar animal
          </button>
        }
      />

      <EstadoCarregamento {...animais}>
        <ul className="animais">
          {(animais.dados ?? []).map((a) => (
            <li key={a.animal_id} className="animal">
              <span className={`animal__foto animal__foto--${a.especie === "Cão" ? "quente" : "verde"}`}>
                {a.foto_url ? (
                  <img src={a.foto_url} alt={`Fotografia de ${a.nome}`} />
                ) : eDeTeste(a) && FOTO[a.especie] ? (
                  <img src={FOTO[a.especie]} alt="" className={`animal__foto-${a.especie === "Cão" ? "cao" : "gato"}`} />
                ) : (
                  <span aria-hidden="true">{emojiDe(a.especie)}</span>
                )}
              </span>
              <div className="animal__nome">
                <h2>{a.nome}</h2>
                <div className="animal__tags">
                  {[a.especie, a.raca, a.sexo].filter(Boolean).map((t) => (
                    <span key={t} className="etiqueta-bloco etiqueta-bloco--verde">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <dl className="animal__detalhes">
                <div>
                  <dt>Idade e peso</dt>
                  <dd>
                    {[idade(a.data_nascimento), a.peso_kg && `${Number(a.peso_kg)} kg`].filter(Boolean).join(" · ") ||
                      "—"}
                  </dd>
                </div>
                <div>
                  <dt>Vacinas</dt>
                  <dd>{a.vacinas || "—"}</dd>
                </div>
                <div>
                  <dt>Notas</dt>
                  <dd>{a.notas || "—"}</dd>
                </div>
                <div>
                  <dt>Último serviço</dt>
                  <dd>
                    {a.ultimo_servico
                      ? `${a.ultimo_servico.descricao ?? "Serviço"} · ${diaMes(a.ultimo_servico.data_hora)}`
                      : "Ainda nenhum"}
                  </dd>
                </div>
              </dl>
              <div className="animal__acoes">
                {/* TODO: abrir o formulário de marcação já com este animal escolhido */}
                <Link to="/#petcare" className="botao botao--verde botao--compacto">
                  Marcar serviço
                </Link>
                <button
                  type="button"
                  className="botao botao--contorno-verde botao--compacto"
                  onClick={() => setAEditar(a)}
                >
                  Editar
                </button>
              </div>
            </li>
          ))}
          <li>
            <button type="button" className="animal animal--novo" onClick={() => setAEditar({})}>
              <span className="animal__mais" aria-hidden="true">
                +
              </span>
              <strong>{animais.dados?.length ? "Adicionar outro animal" : "Adicionar o seu primeiro animal"}</strong>
              <span>Nome, espécie, raça e data de nascimento.</span>
            </button>
          </li>
        </ul>
      </EstadoCarregamento>

      <div className="conta__duplo">
        <Painel titulo="Próximas marcações" rodape="Receberá um lembrete automático antes de cada marcação.">
          <EstadoCarregamento {...historico} vazio={!proximas.length} mensagemVazio="Não tem marcações agendadas.">
            <ul className="linhas">
              {proximas.map((m) => (
                <LinhaMarcacao key={m.marcacao_id} m={m} />
              ))}
            </ul>
          </EstadoCarregamento>
        </Painel>

        <Painel titulo="Últimas encomendas">
          <EstadoCarregamento {...historico} vazio={!encomendas.length} mensagemVazio="Ainda não fez encomendas.">
            <ul className="linhas">
              {encomendas.map((f) => (
                <LinhaEncomenda key={f.fatura_id} f={f} />
              ))}
            </ul>
          </EstadoCarregamento>
        </Painel>
      </div>

      {aEditar && (
        <FormularioAnimal
          animal={aEditar.animal_id ? aEditar : null}
          onFechar={() => setAEditar(null)}
          onGuardado={() => {
            setAEditar(null);
            animais.recarregar();
          }}
        />
      )}
    </>
  );
}
