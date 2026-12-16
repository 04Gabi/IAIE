import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { SiteCabecalho, SiteRodape } from "../../components/Site";
import { useAuth } from "../../auth/AuthContext";
import { useDados } from "../../lib/useDados";
import { iniciais } from "../../lib/formatar";
import "./Conta.css";

const MENU = [
  { para: "/conta", rotulo: "Os meus animais" },
  { para: "/conta/dados", rotulo: "Dados pessoais" },
  { para: "/conta/encomendas", rotulo: "Encomendas" },
  { para: "/conta/marcacoes", rotulo: "Marcações" },
  { para: "/conta/faturas", rotulo: "Faturas" },
  { para: "/conta/favoritos", rotulo: "Favoritos" },
];

/** Conta do Cliente (Figma): cabeçalho do site, menu à esquerda e a secção escolhida à direita. */
export default function ContaLayout() {
  const { user, terminarSessao } = useAuth();
  const navigate = useNavigate();
  // Marcações e faturas do cliente; partilhadas por todas as secções da conta
  const historico = useDados("/api/client/history");
  const nome = user?.Cliente?.nome ?? user?.email ?? "";

  return (
    <div className="site conta">
      <SiteCabecalho />

      <div className="conta__conteudo">
        <nav className="conta__menu" aria-label="A minha conta">
          <div className="conta__utilizador">
            <span className="avatar" aria-hidden="true">
              {iniciais(nome)}
            </span>
            <span className="conta__nome">
              <strong>{nome}</strong>
              <span>{user?.email}</span>
            </span>
          </div>
          {MENU.map(({ para, rotulo }) => (
            <NavLink key={para} to={para} end className="conta__item">
              {rotulo}
            </NavLink>
          ))}
          <hr className="conta__divisor" />
          <button
            type="button"
            className="conta__item conta__item--sair"
            onClick={() => {
              terminarSessao();
              navigate("/");
            }}
          >
            Terminar sessão
          </button>
        </nav>

        <main className="conta__principal">
          <Outlet context={{ historico }} />
        </main>
      </div>

      <SiteRodape />
    </div>
  );
}
