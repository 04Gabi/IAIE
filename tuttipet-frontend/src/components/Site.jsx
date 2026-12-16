import { Link, useNavigate } from "react-router-dom";
import Logo from "./Logo";
import { useAuth } from "../auth/AuthContext";
import { paginaInicialDe } from "../auth/perfis";
import { useCarrinho } from "../carrinho/CarrinhoContext";
import "./Site.css";

/** Barra promocional, cabeçalho e navegação do site (iguais em todas as páginas públicas e na conta). */
export function SiteCabecalho() {
  const { user, eEquipa, terminarSessao } = useAuth();
  const { totalItens } = useCarrinho();
  const navigate = useNavigate();
  const primeiroNome = (user?.Cliente?.nome ?? user?.email ?? "").split(/[\s@]/)[0];

  return (
    <>
      <div className="barra-promo">
        <p>Entrega grátis em compras superiores a 49€</p>
        <p className="barra-promo__destaque">Marcações PetCare disponíveis 24/7</p>
      </div>

      <header className="cabecalho">
        <Logo />
        <form
          className="pesquisa"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = new FormData(e.currentTarget).get("q")?.toString().trim();
            navigate(q ? `/loja?q=${encodeURIComponent(q)}` : "/loja");
          }}
        >
          <input
            type="search"
            name="q"
            className="pesquisa__input"
            placeholder="Pesquisar rações, brinquedos, serviços…"
            aria-label="Pesquisar"
          />
          <button type="submit" className="pesquisa__botao">Pesquisar</button>
        </form>
        <div className="cabecalho__acoes">
          {user ? (
            <>
              <Link to={paginaInicialDe(user.role)} className="link-acao">
                {eEquipa ? "Área de gestão" : `Olá, ${primeiroNome}`}
              </Link>
              <button
                type="button"
                className="link-acao link-acao--botao"
                onClick={() => {
                  terminarSessao();
                  navigate("/");
                }}
              >
                Sair
              </button>
            </>
          ) : (
            <Link to="/entrar" className="link-acao">Entrar</Link>
          )}
          {!eEquipa && (
            <>
              <Link to="/conta/favoritos" className="link-acao">Favoritos</Link>
              <Link to="/carrinho" className="botao botao--verde botao--pequeno">
                Carrinho · {totalItens}
              </Link>
            </>
          )}
        </div>
      </header>

      <nav className="navegacao" aria-label="Principal">
        <Link to="/loja?animal=cao">Cão</Link>
        <Link to="/loja?animal=gato">Gato</Link>
        <Link to="/loja?animal=outros">Outros animais</Link>
        <Link to="/loja">Promoções</Link>
        <Link to="/petcare" className="tag tag--laranja">PetCare · Banhos e Tosquias</Link>
        <Link to={eEquipa ? "/gestao/marcacoes" : "/conta/marcacoes"}>Marcações</Link>
        <a href="#">Blog</a>
      </nav>
    </>
  );
}

export function SiteRodape() {
  return (
    <footer className="rodape">
      <div className="rodape__interior">
        <div className="rodape__colunas">
          <div className="rodape__marca">
            <Logo variante="claro" />
            <p>Cuidamos do seu pet como se fosse nosso. PetShop online e PetCare ao domicílio.</p>
          </div>
          <div className="rodape__coluna">
            <h3>Links rápidos</h3>
            <a href="#">Ajuda</a>
            <Link to="/conta/marcacoes">Marcações</Link>
            <Link to="/petcare">Banhos e Tosquias</Link>
            <a href="#">Blog</a>
          </div>
          <div className="rodape__coluna">
            <h3>Sobre nós</h3>
            <a href="#">Quem somos</a>
            <a href="#">Trabalhar na TuttiPet</a>
            <a href="#">Lojas</a>
          </div>
          <div className="rodape__coluna">
            <h3>Informação</h3>
            <a href="#">Acessibilidade</a>
            <a href="#">Política de Privacidade</a>
            <a href="#">Política de Cookies</a>
          </div>
        </div>
        <hr className="rodape__divisor" />
        <div className="rodape__inferior">
          <p>© 2026 TuttiPet · Projeto académico IAIE · Universidade do Minho</p>
          <ul className="pagamentos">
            {["Visa", "Mastercard", "Multibanco", "Stripe"].map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
