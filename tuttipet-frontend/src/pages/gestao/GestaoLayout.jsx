import { NavLink, Outlet, useNavigate, useSearchParams } from "react-router-dom";
import Logo from "../../components/Logo";
import { useAuth } from "../../auth/AuthContext";
import { NOME_PERFIL, temNivel } from "../../auth/perfis";
import "../../components/Blocos.css";
import "./Gestao.css";

// Cada entrada só aparece a partir do perfil indicado (mesma hierarquia do backend)
const MENU_GESTAO = [
  { para: "/gestao", rotulo: "Painel", minimo: "funcionario" },
  { para: "/gestao/marcacoes", rotulo: "Marcações", minimo: "funcionario" },
  { para: "/gestao/stock", rotulo: "Stock", minimo: "gestor" },
  { para: "/gestao/fornecedores", rotulo: "Fornecedores e cotações", minimo: "gestor" },
  { para: "/gestao/integracoes", rotulo: "Erros de integração", minimo: "admin" },
];

/** Gestão de Stock (Figma): barra lateral verde, barra superior com pesquisa e perfil. */
export default function GestaoLayout() {
  const { user, role, terminarSessao } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const pesquisa = params.get("q") ?? "";

  return (
    <div className="gestao">
      <aside className="gestao__lateral">
        <Logo variante="lateral" />
        <nav className="gestao__menu" aria-label="Gestão">
          {MENU_GESTAO.filter((m) => temNivel(role, m.minimo)).map(({ para, rotulo }) => (
            <NavLink key={para} to={para} end className="gestao__item">
              {rotulo}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          className="gestao__item gestao__sair"
          onClick={() => {
            terminarSessao();
            navigate("/entrar");
          }}
        >
          Terminar sessão
        </button>
      </aside>

      <div className="gestao__principal">
        <header className="gestao__topo">
          {/* A pesquisa fica no endereço (?q=) para as páginas de stock e fornecedores a usarem */}
          {temNivel(role, "gestor") ? (
            <input
              type="search"
              className="gestao__pesquisa"
              placeholder="Pesquisar produto, referência ou fornecedor…"
              aria-label="Pesquisar produto, referência ou fornecedor"
              value={pesquisa}
              onChange={(e) => {
                const q = e.target.value;
                setParams(q ? { q } : {}, { replace: true });
              }}
            />
          ) : (
            <span />
          )}
          <div className="gestao__utilizador">
            <span className="etiqueta-bloco etiqueta-bloco--verde">Perfil: {NOME_PERFIL[role]}</span>
            <span className="gestao__avatar" title={user?.email} aria-hidden="true">
              {(user?.email ?? "?")[0].toUpperCase()}
            </span>
          </div>
        </header>
        <main className="gestao__conteudo">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function TituloGestao({ titulo, descricao, acoes }) {
  return (
    <div className="gestao__titulo">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {acoes && <div className="gestao__acoes">{acoes}</div>}
    </div>
  );
}

export function Indicador({ titulo, valor, nota, cor }) {
  return (
    <div className="indicador-g">
      <span className="indicador-g__titulo">{titulo}</span>
      <strong className={`indicador-g__valor ${cor ? `indicador-g__valor--${cor}` : ""}`}>{valor}</strong>
      {nota && <span className="indicador-g__nota">{nota}</span>}
    </div>
  );
}
