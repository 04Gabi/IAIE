import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Logo from "../components/Logo";
import { useAuth } from "../auth/AuthContext";
import { paginaInicialDe } from "../auth/perfis";
import { ESPECIES } from "../lib/animais";
import { api } from "../lib/api";
import caoLaco from "../assets/registo/cao-laco.png";
import "./LoginPage.css";
import "./RegistoPage.css";

const SEGUINTE = [
  ["Os seus dados", "Usamos o NIF para criar o seu perfil e emitir as faturas."],
  ["O seu primeiro animal", "Opcional: nome, espécie e raça, para marcar serviços mais depressa."],
  ["Pronto a comprar e marcar", "Carrinho único para produtos e serviços."],
];


// Mesma validação que o backend e o WF1 fazem ao NIF
function nifValido(nif) {
  if (!/^\d{9}$/.test(nif) || !"1235689".includes(nif[0])) return false;
  let soma = 0;
  for (let i = 0; i < 8; i++) soma += Number(nif[i]) * (9 - i);
  const resto = soma % 11;
  return (resto < 2 ? 0 : 11 - resto) === Number(nif[8]);
}

function validar(d) {
  const erros = {};
  if (!d.nome.trim()) erros.nome = "Indique o nome completo.";
  if (!nifValido(d.nif)) erros.nif = "NIF inválido. Verifique os 9 dígitos.";
  if (d.telemovel && !/^9\d{8}$/.test(d.telemovel)) erros.telemovel = "Telemóvel com 9 dígitos, a começar por 9.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) erros.email = "E-mail inválido.";
  if (!/^\d{4}-\d{3}$/.test(d.codigo_postal)) erros.codigo_postal = "Indique o código postal (0000-000).";
  if (!d.cidade.trim()) erros.cidade = "Indique a cidade.";
  if (d.password.length < 8) erros.password = "Mínimo 8 caracteres.";
  if (d.confirmar !== d.password) erros.confirmar = "As palavras-passe não coincidem.";
  if (!d.rgpd) erros.rgpd = "Tem de aceitar a Política de Privacidade.";
  return erros;
}

const soDigitos = (v) => v.replace(/\D/g, "");

function Campo({ id, rotulo, erro, ajuda, children }) {
  return (
    <div className="campo">
      <label htmlFor={id} className="campo__rotulo">
        {rotulo}
      </label>
      <span className={erro ? "campo__caixa campo__caixa--erro" : "campo__caixa"}>{children}</span>
      {erro ? (
        <span id={`${id}-erro`} className="campo__erro">
          {erro}
        </span>
      ) : (
        ajuda && <span className="campo__ajuda">{ajuda}</span>
      )}
    </div>
  );
}

function PassoAnimal({ aoTerminar }) {
  const { pedido } = useAuth();
  const [animal, setAnimal] = useState({ nome: "", especie: "Cão", raca: "" });
  const [erro, setErro] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    if (!animal.nome.trim()) return setErro("Indique o nome do animal, ou salte este passo.");
    setErro("");
    setAEnviar(true);
    try {
      await pedido("/api/client/animals", { method: "POST", body: animal });
      aoTerminar();
    } catch (err) {
      setErro(err.message);
      setAEnviar(false);
    }
  }

  return (
    <form className="login__form registo__form" onSubmit={guardar} noValidate>
      <Progresso passo={2} />
      <h1 className="login__titulo">O seu primeiro animal</h1>
      <p className="login__intro">Opcional. Com estes dados, marcar um banho ou um passeio fica mais rápido.</p>

      <Campo id="animal-nome" rotulo="Nome">
        <input id="animal-nome" placeholder="Ex.: Nala" value={animal.nome} onChange={(e) => setAnimal({ ...animal, nome: e.target.value })} />
      </Campo>
      <div className="registo__linha">
        <Campo id="animal-especie" rotulo="Espécie">
          <select id="animal-especie" value={animal.especie} onChange={(e) => setAnimal({ ...animal, especie: e.target.value })}>
            {ESPECIES.map((s) => (
              <option key={s.nome} value={s.nome}>
                {s.emoji} {s.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="animal-raca" rotulo="Raça">
          <input id="animal-raca" placeholder="Ex.: Pastor Alemão" value={animal.raca} onChange={(e) => setAnimal({ ...animal, raca: e.target.value })} />
        </Campo>
      </div>

      {erro && (
        <p className="login__erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="login__botao login__botao--principal" disabled={aEnviar}>
        {aEnviar ? "A guardar…" : "Guardar e começar"}
      </button>
      <button type="button" className="login__botao login__botao--contorno" onClick={aoTerminar}>
        Saltar este passo
      </button>
    </form>
  );
}

function Progresso({ passo }) {
  return (
    <div className="registo__progresso">
      <span>Passo {passo} de 2 · {passo === 1 ? "Os seus dados" : "O seu animal"}</span>
      <div className="registo__barras" aria-hidden="true">
        <span className="registo__barra registo__barra--feita" />
        <span className={passo === 2 ? "registo__barra registo__barra--feita" : "registo__barra"} />
      </div>
    </div>
  );
}

export default function RegistoPage() {
  const { user, registar } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [d, setD] = useState({
    nome: "",
    nif: "",
    telemovel: "",
    email: "",
    morada: "",
    codigo_postal: "",
    cidade: "",
    password: "",
    confirmar: "",
    rgpd: false,
  });
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [passo, setPasso] = useState(1);
  const [aviso, setAviso] = useState("");
  const [cpInexistente, setCpInexistente] = useState("");
  const ultimoCp = useRef("");

  // Quem já tem sessão não se regista outra vez
  if (user && passo === 1 && !aEnviar) return <Navigate to={paginaInicialDe(user.role)} replace />;

  const mudar = (campo, filtro) => (e) => {
    const valor = e.target.type === "checkbox" ? e.target.checked : filtro ? filtro(e.target.value) : e.target.value;
    setD((atual) => ({ ...atual, [campo]: valor }));
    if (erros[campo]) setErros((atual) => ({ ...atual, [campo]: undefined }));
  };

  // Código postal completo: pergunta a cidade ao backend, que consulta a geoapi.pt
  async function mudarCodigoPostal(e) {
    const n = soDigitos(e.target.value).slice(0, 7);
    const cp = n.length > 4 ? `${n.slice(0, 4)}-${n.slice(4)}` : n;
    ultimoCp.current = cp;
    setD((atual) => ({ ...atual, codigo_postal: cp }));
    setErros((atual) => ({ ...atual, codigo_postal: undefined }));
    if (n.length !== 7) return;

    setD((atual) => ({ ...atual, cidade: "" })); // não deixar a cidade do código anterior
    try {
      const r = await api(`/api/postal-codes/${cp}`);
      if (ultimoCp.current !== cp || !r.cidade) return; // entretanto o código mudou
      setD((atual) => ({ ...atual, cidade: r.cidade }));
      setErros((atual) => ({ ...atual, cidade: undefined }));
    } catch (err) {
      if (ultimoCp.current !== cp || err.status !== 404) return; // API em baixo: escreve-se a cidade à mão
      setCpInexistente(cp);
      setErros((atual) => ({ ...atual, codigo_postal: "Este código postal não existe." }));
    }
  }

  async function submeter(e) {
    e.preventDefault();
    setErroGeral("");
    const novos = validar(d);
    if (d.codigo_postal && d.codigo_postal === cpInexistente) novos.codigo_postal = "Este código postal não existe.";
    setErros(novos);
    if (Object.keys(novos).length) return;

    setAEnviar(true);
    try {
      const r = await registar({
        nome: d.nome.trim(),
        nif: d.nif,
        telemovel: d.telemovel || undefined,
        email: d.email.trim(),
        morada: d.morada.trim() || undefined,
        codigo_postal: d.codigo_postal || undefined,
        cidade: d.cidade.trim() || undefined,
        password: d.password,
      });
      // Se o SAP estiver em baixo, o WF1 regista na mesma e avisa
      setAviso(r.integracoes?.sap_bp_id ? "" : r.mensagem ?? "");
      setPasso(2);
    } catch (err) {
      const campo = err.detalhes?.detalhes?.campo;
      if (campo) setErros({ [campo]: err.message });
      else setErroGeral(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  const terminar = () => navigate(location.state?.de ?? "/conta", { replace: true });
  const props = (campo) => ({
    id: campo,
    value: d[campo],
    "aria-invalid": Boolean(erros[campo]),
    "aria-describedby": erros[campo] ? `${campo}-erro` : undefined,
  });

  return (
    <div className="login registo">
      <div className="login__painel-form">
        <Logo variante="pequeno" />

        <div className="login__centro">
          {passo === 2 ? (
            <div className="registo__passo2">
              {aviso && <p className="registo__aviso">{aviso}</p>}
              <PassoAnimal aoTerminar={terminar} />
            </div>
          ) : (
            <form className="login__form registo__form" onSubmit={submeter} noValidate>
              <Progresso passo={1} />
              <h1 className="login__titulo">Crie a sua conta</h1>
              <p className="login__intro">
                Precisamos de alguns dados para a fatura-recibo e para as suas marcações. O registo é feito por si,
                sem esperas.
              </p>

              <Campo id="nome" rotulo="Nome completo" erro={erros.nome}>
                <input {...props("nome")} autoComplete="name" placeholder="Ex.: Ana Ferreira" onChange={mudar("nome")} />
              </Campo>

              <div className="registo__linha">
                <Campo id="nif" rotulo="NIF" erro={erros.nif} ajuda="Usado na fatura. 9 dígitos.">
                  <input
                    {...props("nif")}
                    inputMode="numeric"
                    maxLength={9}
                    placeholder="123 456 789"
                    onChange={mudar("nif", soDigitos)}
                  />
                </Campo>
                <Campo id="telemovel" rotulo="Telemóvel" erro={erros.telemovel}>
                  <input
                    {...props("telemovel")}
                    type="tel"
                    autoComplete="tel-national"
                    inputMode="numeric"
                    maxLength={9}
                    placeholder="9XX XXX XXX"
                    onChange={mudar("telemovel", soDigitos)}
                  />
                </Campo>
              </div>

              <Campo id="email" rotulo="E-mail" erro={erros.email}>
                <input {...props("email")} type="email" autoComplete="email" placeholder="nome@exemplo.pt" onChange={mudar("email")} />
              </Campo>

              <Campo id="morada" rotulo="Morada" erro={erros.morada}>
                <input {...props("morada")} autoComplete="street-address" placeholder="Rua, n.º, andar" onChange={mudar("morada")} />
              </Campo>

              <div className="registo__linha">
                <Campo id="codigo_postal" rotulo="Código postal" erro={erros.codigo_postal}>
                  <input
                    {...props("codigo_postal")}
                    autoComplete="postal-code"
                    maxLength={8}
                    placeholder="0000-000"
                    onChange={mudarCodigoPostal}
                  />
                </Campo>
                <Campo id="cidade" rotulo="Cidade" erro={erros.cidade}>
                  <input {...props("cidade")} autoComplete="address-level2" placeholder="Braga" onChange={mudar("cidade")} />
                </Campo>
              </div>

              <div className="registo__linha">
                <Campo id="password" rotulo="Palavra-passe" erro={erros.password} ajuda="Mínimo 8 caracteres">
                  <input
                    {...props("password")}
                    type={mostrar ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    onChange={mudar("password")}
                  />
                  <button type="button" className="campo__mostrar" onClick={() => setMostrar((m) => !m)} aria-pressed={mostrar}>
                    {mostrar ? "Esconder" : "Mostrar"}
                  </button>
                </Campo>
                <Campo id="confirmar" rotulo="Confirmar palavra-passe" erro={erros.confirmar}>
                  <input
                    {...props("confirmar")}
                    type={mostrar ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    onChange={mudar("confirmar")}
                  />
                </Campo>
              </div>

              <div>
                <label className="caixa-selecao">
                  <input type="checkbox" checked={d.rgpd} onChange={mudar("rgpd")} aria-invalid={Boolean(erros.rgpd)} />
                  <span className="caixa-selecao__caixa" aria-hidden="true">✓</span>
                  Li e aceito a Política de Privacidade (RGPD)
                </label>
                {erros.rgpd && <span className="campo__erro registo__erro-rgpd">{erros.rgpd}</span>}
              </div>

              {erroGeral && (
                <p className="login__erro" role="alert">
                  {erroGeral}
                </p>
              )}

              <button type="submit" className="login__botao login__botao--principal" disabled={aEnviar}>
                {aEnviar ? "A criar a conta (Moloni e SAP)…" : "Criar conta e continuar"}
              </button>

              <p className="login__registo">
                Já tem conta?{" "}
                <Link to="/entrar" state={location.state} className="login__link">
                  Iniciar sessão
                </Link>
              </p>
            </form>
          )}
        </div>

        <p className="login__rodape">© 2026 TuttiPet · Política de Privacidade · Ajuda</p>
      </div>

      <aside className="registo__painel-visual">
        <div className="registo__imagem" aria-hidden="true">
          <img src={caoLaco} alt="" />
        </div>
        <h2>O que acontece a seguir</h2>
        <ol className="registo__seguinte">
          {SEGUINTE.map(([titulo, texto], i) => (
            <li key={titulo}>
              <span className="registo__numero">{i + 1}</span>
              <span>
                <strong>{titulo}</strong>
                {texto}
              </span>
            </li>
          ))}
        </ol>
        <p className="registo__rgpd">Só guardamos o necessário para faturação e marcações, em linha com o RGPD.</p>
      </aside>
    </div>
  );
}
