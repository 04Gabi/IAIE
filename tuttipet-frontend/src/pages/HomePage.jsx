import { useState } from "react";
import { Link } from "react-router-dom";
import "./HomePage.css";
import { SiteCabecalho, SiteRodape } from "../components/Site";
import CartaoProduto from "../components/CartaoProduto";
import { usePublico } from "../lib/usePublico";
import { euros, normalizar } from "../lib/formatar";
import { fotoProduto } from "../lib/fotosProdutos";

import hero1 from "../assets/home/hero-1.png";
import hero2 from "../assets/home/hero-2.png";
import hero3 from "../assets/home/hero-3.png";
import servicoBanho from "../assets/home/servico-banho-figma.jpg";
import servicoPetSitting from "../assets/home/servico-petsitting-figma.jpg";
import servicoPasseios from "../assets/home/servico-passeios-figma.jpg";
import categoriaCao from "../assets/home/categoria-cao.png";
import categoriaGato from "../assets/home/categoria-gato.png";
import categoriaOutros from "../assets/home/categoria-outros.png";
import promocao1 from "../assets/home/promocao-1.png";
import promocao2 from "../assets/home/promocao-2.png";
import artigoAnsiedade from "../assets/home/artigo-ansiedade.jpg";
import artigoCalor from "../assets/home/artigo-calor.jpg";
import artigoBanho from "../assets/home/artigo-banho.jpg";

// Dados estáticos do mockup. Os produtos vêm do backend (/api/catalog).
// imgClass: recorte da imagem dentro do quadro, igual ao do Figma.
const SERVICOS = [
  { nome: "Banho e Tosquia", tipo: "grooming", procura: ["banho", "tosquia"], img: servicoBanho, imgClass: "crop-cover" },
  { nome: "Pet Sitting", tipo: "petsitting", procura: ["pet sitting", "petsitting"], img: servicoPetSitting, imgClass: "crop-cover" },
  { nome: "Passeios", tipo: "passeios", procura: ["passeio"], img: servicoPasseios, imgClass: "crop-cover" },
];

// Preço "desde" do serviço, a partir dos serviços reais (/api/catalog), com IVA
function precoServico(servico, servicosReais, aCarregar) {
  const precos = servicosReais
    .filter((r) => servico.procura.some((p) => normalizar(r.nome).includes(p)))
    .map((r) => r.preco_com_iva);
  if (precos.length) return `desde ${euros(Math.min(...precos))}/h`;
  return aCarregar ? " " : "Em breve";
}

const CATEGORIAS = [
  { nome: "Cão", descricao: "Snacks, brinquedos, trelas e acessórios", img: categoriaCao, variante: "cao" },
  { nome: "Gato", descricao: "Ração, areias, arranhadores e camas", img: categoriaGato, variante: "gato" },
  { nome: "Outros animais", descricao: "Aves, roedores, peixes e tartarugas", img: categoriaOutros, variante: "outros" },
];

const MARCAS = ["Pescot", "Purenatural", "Royal Canin", "Purina Pro Plan", "Advance", "Kong", "Weego"];

const ARTIGOS = [
  {
    titulo: "Ansiedade de separação: como ajudar o seu pet",
    resumo: "Pequenos hábitos que tornam as suas ausências mais calmas.",
    img: artigoAnsiedade,
    imgClass: "crop-ansiedade",
  },
  {
    titulo: "Calor no verão: como manter o seu pet seguro",
    resumo: "Sombra, água fresca e os sinais de alerta a vigiar.",
    img: artigoCalor,
    imgClass: "crop-cover",
  },
  {
    titulo: "Primeiro banho: o que esperar",
    resumo: "Como preparar o seu animal para o grooming ao domicílio.",
    img: artigoBanho,
    imgClass: "crop-artigo-banho",
  },
];

const BENEFICIOS = [
  { titulo: "Entrega em 24h", texto: "Em casa, a partir de 24h" },
  { titulo: "Entrega grátis", texto: "Em compras acima de 49€" },
  { titulo: "Checkout único", texto: "Produtos e serviços no mesmo carrinho" },
  { titulo: "Lembretes automáticos", texto: "Nunca falhe uma marcação" },
];

function Recorte({ src, className = "", fundo = "verde" }) {
  // Quadro com fundo de cor e a imagem recortada lá dentro
  return (
    <div className={`recorte recorte--${fundo}`}>
      <img src={src} alt="" className={`recorte__img ${className}`} />
    </div>
  );
}

// Separadores das sugestões: palavras procuradas no nome e na descrição do produto
// (palavras inteiras: "ração" não conta como "cão")
const SEPARADOR_FILTRO = {
  gato: (t) => /\bgato|\bgatos\b|\bareia|arranhador/.test(t),
  cao: (t) => /\bcao\b|\bcaes\b|peitoral|coleira|trela/.test(t),
};
const SEPARADORES = [
  ["gato", "Gato"],
  ["cao", "Cão"],
];

export default function HomePage() {
  const [separador, setSeparador] = useState("gato");
  const catalogo = usePublico("/api/catalog?tipo=produto");
  const servicosReais = usePublico("/api/catalog?tipo=servico");
  const todos = catalogo.dados?.itens ?? [];
  const doAnimal = todos.filter((p) => SEPARADOR_FILTRO[separador](normalizar(`${p.nome} ${p.descricao ?? ""}`)));
  // Primeiro os do animal escolhido; se forem poucos, completa com outros produtos
  // Com stock e com foto primeiro, para a montra ficar como no Figma
  const montra = (a, b) => Number(a.esgotado) - Number(b.esgotado) || Number(!fotoProduto(a)) - Number(!fotoProduto(b));
  const sugestoes = [...doAnimal.sort(montra), ...todos.filter((p) => !doAnimal.includes(p)).sort(montra)].slice(0, 5);

  return (
    <div className="home site">
      <SiteCabecalho />

      <main>
        {/* Hero */}
        <section className="seccao seccao--hero">
          <div className="hero">
            <div className="hero__texto">
              <span className="tag tag--verde">PetShop + PetCare num só checkout</span>
              <h1 className="hero__titulo">Tudo o que o seu pet precisa num só carrinho</h1>
              <p className="hero__descricao">
                Compre rações e acessórios e marque banhos, tosquias e pet sitting ao domicílio. Pague
                uma vez e receba a fatura na hora.
              </p>
              <div className="hero__botoes">
                <Link to="/loja" className="botao botao--laranja">Comprar na PetShop</Link>
                <Link to="/petcare" className="botao botao--contorno-branco">Marcar PetCare</Link>
              </div>
            </div>
            <div className="hero__imagem" aria-hidden="true">
              <img src={hero1} alt="" />
              <img src={hero2} alt="" />
              <img src={hero3} alt="" />
            </div>
          </div>
        </section>

        {/* Benefícios */}
        <section className="seccao seccao--beneficios">
          <ul className="beneficios">
            {BENEFICIOS.map((b) => (
              <li key={b.titulo} className="beneficio">
                <strong>{b.titulo}</strong>
                <span>{b.texto}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* PetCare */}
        <section className="seccao" id="petcare">
          <div className="petcare">
            <div className="petcare__texto">
              <span className="tag tag--laranja">PetCare · ao domicílio</span>
              <h2 className="petcare__titulo">Banhos, tosquias e pet sitting Marque em 1 minuto</h2>
              <p className="petcare__descricao">
                Escolha o animal, a data e a hora. Atribuímos automaticamente um Pet Sitter disponível
                e enviamos um lembrete antes da visita.
              </p>
              <Link to="/petcare" className="botao botao--verde">Ver horários disponíveis</Link>
            </div>
            <ul className="servicos">
              {SERVICOS.map((s) => (
                <li key={s.nome}>
                  <Link to={`/petcare?tipo=${s.tipo}`} className="servico">
                    <Recorte src={s.img} className={s.imgClass} />
                    <strong className="servico__nome">{s.nome}</strong>
                    <span className="servico__preco">
                      {precoServico(s, servicosReais.dados?.itens ?? [], servicosReais.aCarregar)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Categorias */}
        <section className="seccao seccao--categorias">
          <div className="titulo-seccao">
            <h2>A TuttiPet tem tudo o que o seu pet precisa!</h2>
            <Link to="/loja" className="link-ver">Ver todas ›</Link>
          </div>
          <div className="categorias">
            {CATEGORIAS.map((c) => (
              <Link key={c.nome} to={`/loja?animal=${c.variante}`} className={`categoria categoria--${c.variante}`}>
                <img src={c.img} alt="" className="categoria__img" />
                <span className="categoria__nome">{c.nome}</span>
                <span className="categoria__descricao">{c.descricao}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* As nossas sugestões */}
        <section className="seccao seccao--gap" id="sugestoes">
          <div className="titulo-seccao">
            <div>
              <h2>As nossas sugestões</h2>
              <p className="titulo-seccao__sub">Encontre tudo o que precisa para o seu animal de estimação</p>
            </div>
            <div className="separadores" role="tablist">
              {SEPARADORES.map(([id, rotulo]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={separador === id}
                  className={`botao botao--pequeno ${separador === id ? "botao--verde" : "botao--contorno-verde"}`}
                  onClick={() => setSeparador(id)}
                >
                  {rotulo}
                </button>
              ))}
            </div>
          </div>
          {catalogo.erro && <p className="aviso-catalogo">Não foi possível carregar os produtos: {catalogo.erro}</p>}
          {catalogo.aCarregar && <p className="aviso-catalogo">A carregar produtos…</p>}
          {!catalogo.aCarregar && !catalogo.erro && !sugestoes.length && (
            <p className="aviso-catalogo">Ainda não há produtos no catálogo.</p>
          )}
          <ul className="produtos">
            {sugestoes.map((p) => (
              <CartaoProduto key={p.id} produto={p} />
            ))}
          </ul>
        </section>

        {/* Promoção */}
        <section className="seccao">
          <div className="promocao">
            <div className="promocao__texto">
              <span className="tag tag--laranja-forte">Exclusivos online</span>
              <h2 className="promocao__titulo">🎅 Chegou o Natal! 🎄</h2>
              <p className="promocao__descricao">Nova coleção - outono/inverno</p>
              <Link to="/loja" className="botao botao--verde">Comprar agora</Link>
            </div>
            <div className="promocao__imagem" aria-hidden="true">
              <img src={promocao1} alt="" className="promocao__img-1" />
              <img src={promocao2} alt="" className="promocao__img-2" />
            </div>
          </div>
        </section>

        {/* Marcas */}
        <section className="seccao seccao--gap">
          <div className="titulo-seccao">
            <h2>Comprar por marca</h2>
            <a href="#" className="link-ver">Ver todas as marcas ›</a>
          </div>
          <ul className="marcas">
            {MARCAS.map((m) => (
              <li key={m}>
                <a href="#" className="marca">{m}</a>
              </li>
            ))}
          </ul>
        </section>

        {/* Blog */}
        <section className="seccao seccao--gap seccao--ultima">
          <div className="titulo-seccao">
            <h2>Consigo no dia a dia</h2>
            <a href="#" className="link-ver">Ver todas as publicações ›</a>
          </div>
          <ul className="artigos">
            {ARTIGOS.map((a) => (
              <li key={a.titulo}>
                <a href="#" className="artigo">
                  <Recorte src={a.img} className={a.imgClass} />
                  <div className="artigo__texto">
                    <strong className="artigo__titulo">{a.titulo}</strong>
                    <span className="artigo__resumo">{a.resumo}</span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <SiteRodape />
    </div>
  );
}
