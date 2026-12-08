import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Logo from "../components/Logo";
import { useAuth } from "../auth/AuthContext";
import { paginaInicialDe } from "../auth/perfis";
import animais1 from "../assets/home/hero-1.png";
import animais2 from "../assets/home/hero-2.png";
import animais3 from "../assets/home/hero-3.png";
import "./LoginPage.css";

const VANTAGENS = [
  "Compre rações e acessórios online",
  "Marque banhos, tosquias e pet sitting",
  "Receba a fatura logo após o pagamento",
];

export default function LoginPage() {
  const { user, iniciarSessao } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [manter, setManter] = useState(true);
  const [erro, setErro] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  // Quem já tem sessão vai diretamente para a sua área
  if (user && !aEnviar) return <Navigate to={paginaInicialDe(user.role)} replace />;

  async function submeter(e) {
    e.preventDefault();
    setErro("");
    setAEnviar(true);
    try {
      const u = await iniciarSessao(email, password, manter);
      // Volta à página que pediu o login, se for uma página deste perfil; senão vai para a sua área.
      // (Se não for, a RotaProtegida redireciona na mesma.)
      navigate(location.state?.de ?? paginaInicialDe(u.role), { replace: true });
    } catch (err) {
      setErro(err.message);
      setAEnviar(false);
    }
  }

  return (
    <div className="login">
      <div className="login__painel-form">
        <Logo variante="pequeno" />

        <div className="login__centro">
          <form className="login__form" onSubmit={submeter} noValidate>
            <h1 className="login__titulo">Bem-vindo de volta</h1>
            <p className="login__intro">
              Inicie sessão para comprar, marcar serviços e acompanhar os seus animais. O acesso
              adapta-se ao seu perfil: cliente, funcionário, gestor ou administrador.
            </p>

            <label className="campo">
              <span className="campo__rotulo">E-mail</span>
              <span className="campo__caixa">
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="nome@exemplo.pt"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </span>
            </label>

            <label className="campo">
              <span className="campo__rotulo">Palavra-passe</span>
              <span className="campo__caixa">
                <input
                  type={mostrar ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="campo__mostrar"
                  onClick={() => setMostrar((m) => !m)}
                  aria-pressed={mostrar}
                >
                  {mostrar ? "Esconder" : "Mostrar"}
                </button>
              </span>
            </label>

            <div className="login__opcoes">
              <label className="caixa-selecao">
                <input type="checkbox" checked={manter} onChange={(e) => setManter(e.target.checked)} />
                <span className="caixa-selecao__caixa" aria-hidden="true">✓</span>
                Manter sessão iniciada
              </label>
              {/* TODO: recuperação de palavra-passe (ainda não existe no backend) */}
              <a href="#" className="login__link">Esqueceu-se da palavra-passe?</a>
            </div>

            {erro && (
              <p className="login__erro" role="alert">
                {erro}
              </p>
            )}

            <button type="submit" className="login__botao login__botao--principal" disabled={aEnviar}>
              {aEnviar ? "A iniciar sessão…" : "Iniciar sessão"}
            </button>

            <div className="login__ou">
              <span />
              ou
              <span />
            </div>

            <button
              type="button"
              className="login__botao login__botao--contorno"
              onClick={() => setErro("O início de sessão com Google ainda não está disponível.")}
            >
              Continuar com Google
            </button>

            <p className="login__registo">
              Ainda não tem conta?{" "}
              <Link to="/registo" state={location.state} className="login__link">Criar conta</Link>
            </p>
          </form>
        </div>

        <p className="login__rodape">© 2026 TuttiPet · Política de Privacidade · Ajuda</p>
      </div>

      <aside className="login__painel-visual">
        <div className="login__imagem" aria-hidden="true">
          <img src={animais1} alt="" />
          <img src={animais2} alt="" />
          <img src={animais3} alt="" />
        </div>
        <h2 className="login__slogan">Um só carrinho para o seu pet</h2>
        <ul className="login__vantagens">
          {VANTAGENS.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
