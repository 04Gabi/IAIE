import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { SiteCabecalho, SiteRodape } from "../components/Site";
import { useAuth } from "../auth/AuthContext";
import { useCarrinho } from "../carrinho/CarrinhoContext";
import { BotaoPdf } from "./conta/partes";
import { dataCurta, euros } from "../lib/formatar";
import { totaisCarrinho } from "../lib/precos";
import { fotoProduto, marcaDe } from "../lib/fotosProdutos";
import { useAgora } from "../lib/useAgora";
import "./CarrinhoPage.css";

const PASSOS = ["Carrinho", "Pagamento", "Confirmação"];
const METODOS = ["Cartão (Stripe)", "Multibanco (referência)"];

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const hora = (iso) => new Date(iso).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });

function Passos({ atual }) {
  return (
    <ol className="passos" aria-label="Passos da compra">
      {PASSOS.map((nome, i) => (
        <li key={nome} className={i <= atual ? "passo passo--feito" : "passo"} aria-current={i === atual ? "step" : undefined}>
          <span className="passo__circulo">{i + 1}</span>
          {nome}
        </li>
      ))}
    </ol>
  );
}

function Quantidade({ produto }) {
  const { alterarQuantidade } = useCarrinho();
  return (
    <div className="quantidade">
      <button
        type="button"
        aria-label={`Tirar uma unidade de ${produto.nome}`}
        onClick={() => alterarQuantidade(produto.id, produto.quantidade - 1)}
      >
        −
      </button>
      <span aria-live="polite">{produto.quantidade}</span>
      <button
        type="button"
        aria-label={`Juntar uma unidade de ${produto.nome}`}
        onClick={() => alterarQuantidade(produto.id, produto.quantidade + 1)}
      >
        +
      </button>
    </div>
  );
}

function CartaoProdutos({ produtos }) {
  const { removerProduto } = useCarrinho();
  return (
    <section className="cartao-c">
      <h2>Produtos</h2>
      <ul className="linhas-c">
        {produtos.map((p) => (
          <li key={p.id} className="linha-c">
            <div className="linha-c__imagem">
              {p.imagem_url || fotoProduto(p) ? (
                <img src={p.imagem_url || fotoProduto(p).img} alt="" />
              ) : (
                <span>Produto</span>
              )}
            </div>
            <div className="linha-c__info">
              <span className="linha-c__marca">{marcaDe(p) ?? p.categoria ?? p.referencia}</span>
              <strong>{p.nome}</strong>
              <span>
                {p.referencia ? `Ref. ${p.referencia} · ` : ""}
                {euros(p.preco_com_iva)} / un
              </span>
            </div>
            <Quantidade produto={p} />
            <strong className="linha-c__preco">{euros(p.preco_com_iva * p.quantidade)}</strong>
            <button type="button" className="link-c link-c--vermelho" onClick={() => removerProduto(p.id)}>
              Remover
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CartaoServicos({ marcacoes, agora }) {
  const { removerMarcacao } = useCarrinho();
  const prazo = marcacoes
    .map((m) => new Date(m.expira_em).getTime())
    .filter((t) => t > agora)
    .sort((a, b) => a - b)[0];

  return (
    <section className="cartao-c">
      <div className="cartao-c__cabecalho">
        <h2>Serviços PetCare</h2>
        {prazo && <span className="etiqueta-c">Horário reservado até às {hora(prazo)}</span>}
      </div>
      <ul className="linhas-c">
        {marcacoes.map((m) => {
          const expirada = new Date(m.expira_em).getTime() <= agora;
          const detalhes = [
            m.animal ? `Animal: ${m.animal.nome}${m.animal.especie ? ` (${m.animal.especie.toLowerCase()})` : ""}` : null,
            dataCurta(m.data_hora, { hora: true }),
            `${Math.round(Number(m.duracao_horas) * 60)} min`,
          ].filter(Boolean);
          return (
            <li key={m.marcacao_id} className={expirada ? "linha-c linha-c--expirada" : "linha-c"}>
              <div className="linha-c__imagem linha-c__imagem--servico">
                <span>Serviço</span>
              </div>
              <div className="linha-c__info">
                <strong className="linha-c__servico">
                  {m.servico} · {m.local === "loja" ? "na loja" : "ao domicílio"}
                </strong>
                <span className="linha-c__detalhe">{detalhes.join(" · ")}</span>
                {m.funcionario && (
                  <span className="linha-c__detalhe">Pet Sitter: {m.funcionario} (atribuído automaticamente)</span>
                )}
                {expirada && (
                  <span className="linha-c__erro">A reserva expirou e não entra no pagamento. Volte a marcar o serviço.</span>
                )}
                <div className="linha-c__acoes">
                  <Link to="/petcare" className="link-c" onClick={() => removerMarcacao(m.marcacao_id)}>
                    {expirada ? "Marcar de novo" : "Alterar horário"}
                  </Link>
                  <button type="button" className="link-c link-c--vermelho" onClick={() => removerMarcacao(m.marcacao_id)}>
                    Remover
                  </button>
                </div>
              </div>
              <strong className="linha-c__preco">{euros(m.preco_com_iva)}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CartaoFaturacao() {
  const { user, eCliente } = useAuth();
  const c = user?.Cliente ?? {};
  const morada = [c.morada, c.cidade].filter(Boolean).join(", ");

  return (
    <section className="cartao-c">
      <h2>Dados de faturação e morada</h2>
      {eCliente ? (
        <>
          <div className="campos-c">
            <label className="campo-c">
              <span>NIF</span>
              <input value={c.nif ?? ""} readOnly />
            </label>
            <label className="campo-c">
              <span>Código postal</span>
              <input value={c.codigo_postal ?? ""} readOnly />
            </label>
          </div>
          <label className="campo-c">
            <span>Morada de entrega e do serviço</span>
            <input value={morada} readOnly />
          </label>
          <p className="nota-c">
            A fatura é feita com estes dados. Para os alterar, vá a{" "}
            <Link to="/conta/dados" className="link-c">Os meus dados</Link>.
          </p>
        </>
      ) : (
        <p className="nota-c">Inicie sessão como cliente para ver os seus dados de faturação.</p>
      )}
    </section>
  );
}

function Confirmacao({ resultado }) {
  const { fatura, aviso, erro_moloni: erroMoloni, total } = resultado;
  return (
    <section className="cartao-c confirmacao-c">
      <span className="confirmacao-c__icone" aria-hidden="true">✓</span>
      <h2>Pagamento confirmado</h2>
      <p>
        Pagou {euros(total ?? fatura?.valor_total)}
        {fatura?.metodo_pagamento ? ` (${fatura.metodo_pagamento})` : ""}. As marcações ficaram confirmadas.
      </p>

      {erroMoloni ? (
        <div className="aviso-c aviso-c--erro" role="alert">
          <strong>{aviso}</strong>
          <span>Erro devolvido pelo Moloni: {erroMoloni}</span>
        </div>
      ) : (
        <div className="aviso-c aviso-c--ok">
          <strong>Documento {fatura?.numero_documento ?? ""} criado no Moloni.</strong>
          <BotaoPdf fatura={fatura} />
        </div>
      )}

      <div className="confirmacao-c__acoes">
        <Link to="/conta/encomendas" className="botao botao--verde botao--medio">Ver as minhas encomendas</Link>
        <Link to="/" className="botao botao--contorno-verde botao--medio">Continuar a comprar</Link>
      </div>
    </section>
  );
}

export default function CarrinhoPage() {
  const { user, eCliente, eEquipa, pedido } = useAuth();
  const carrinho = useCarrinho();
  const agora = useAgora();

  const [metodo, setMetodo] = useState(METODOS[0]);
  const [fase, setFase] = useState(0); // 0 carrinho, 1 a pagar, 2 confirmação
  const [erro, setErro] = useState("");
  const [validacao, setValidacao] = useState(null); // resposta de /api/checkout/quote
  const [resultado, setResultado] = useState(null);

  const { produtos, removerMarcacao, esvaziar } = carrinho;
  const marcacoes = carrinho.marcacoes;
  const ativas = useMemo(() => marcacoes.filter((m) => new Date(m.expira_em).getTime() > agora), [marcacoes, agora]);
  const totais = totaisCarrinho(produtos, ativas);

  const corpo = useMemo(
    () => ({
      produtos: produtos.map((p) => ({ id_produto: p.id, quantidade: p.quantidade })),
      marcacoes: ativas.map((m) => m.marcacao_id),
    }),
    [produtos, ativas]
  );
  const chaveCorpo = JSON.stringify(corpo);
  const temItens = corpo.produtos.length + corpo.marcacoes.length > 0;

  // O backend confirma preços, stock e reservas sempre que o carrinho muda.
  useEffect(() => {
    if (!eCliente || !temItens || fase !== 0) return;
    let ativo = true;
    pedido("/api/checkout/quote", { method: "POST", body: JSON.parse(chaveCorpo) })
      .then((r) => ativo && setValidacao({ ...r, erro: null }))
      .catch((e) => ativo && setValidacao({ erro: e.message }));
    return () => {
      ativo = false;
    };
  }, [eCliente, temItens, fase, chaveCorpo, pedido]);

  async function pagar() {
    setErro("");
    setFase(1);
    try {
      const c = await pedido("/api/checkout", { method: "POST", body: corpo });
      if (c.pagamento?.modo !== "simulado") {
        throw new Error("O backend está configurado para a Stripe. Para a demonstração use PAYMENT_MODE=simulado no backend/.env.");
      }
      const r = await pedido("/api/checkout/confirm", { method: "POST", body: { fatura_id: c.fatura_id } });
      setResultado({ ...r, total: c.total });
      esvaziar();
      setFase(2);
    } catch (e) {
      // Reserva expirada: tira essa marcação do carrinho para o cliente poder pagar o resto
      const expirada = e.detalhes?.detalhes?.marcacao_id;
      if (expirada) removerMarcacao(expirada);
      setErro(e.message);
      setFase(0);
    }
  }

  const total = validacao && !validacao.erro ? validacao.total : totais.total;
  const nProdutos = produtos.length;

  let conteudo;
  if (fase === 2 && resultado) {
    conteudo = <Confirmacao resultado={resultado} />;
  } else if (carrinho.vazio) {
    conteudo = (
      <section className="cartao-c vazio-c">
        <h2>O carrinho está vazio</h2>
        <p>Junte rações e acessórios da PetShop ou marque um serviço PetCare.</p>
        <div className="confirmacao-c__acoes">
          <Link to="/" className="botao botao--laranja botao--medio">Ir à PetShop</Link>
          <Link to="/petcare" className="botao botao--contorno-verde botao--medio">Marcar PetCare</Link>
        </div>
      </section>
    );
  } else {
    conteudo = (
      <div className="carrinho__colunas">
        <div className="carrinho__esquerda">
          {produtos.length > 0 && <CartaoProdutos produtos={produtos} />}
          {marcacoes.length > 0 && <CartaoServicos marcacoes={marcacoes} agora={agora} />}
          <CartaoFaturacao />
        </div>

        <aside className="cartao-c resumo-c" aria-label="Resumo da encomenda">
          <h2>Resumo da encomenda</h2>
          <dl className="resumo-c__linhas">
            <div>
              <dt>Produtos</dt>
              <dd>{euros(totais.produtos)}</dd>
            </div>
            <div>
              <dt>Serviços</dt>
              <dd>{euros(totais.servicos)}</dd>
            </div>
            <div>
              <dt>Entrega</dt>
              <dd className="resumo-c__gratis">Grátis</dd>
            </div>
            <div>
              <dt>IVA ({totais.taxa}%) incluído</dt>
              <dd>{euros(validacao?.iva ?? totais.iva)}</dd>
            </div>
          </dl>
          <hr />
          <div className="resumo-c__total">
            <span>Total</span>
            <strong>{euros(total)}</strong>
          </div>

          <fieldset className="metodos-c" disabled={fase !== 0}>
            <legend>Método de pagamento</legend>
            {METODOS.map((m) => (
              <label key={m} className={metodo === m ? "metodo-c metodo-c--ativo" : "metodo-c"}>
                <input type="radio" name="metodo" value={m} checked={metodo === m} onChange={() => setMetodo(m)} />
                <span className="metodo-c__radio" aria-hidden="true" />
                {m}
              </label>
            ))}
          </fieldset>

          {validacao?.erro && (
            <p className="aviso-c aviso-c--erro" role="alert">
              {validacao.erro}
            </p>
          )}
          {erro && (
            <p className="aviso-c aviso-c--erro" role="alert">
              {erro}
            </p>
          )}

          {eCliente ? (
            <button
              type="button"
              className="botao botao--laranja botao--largo"
              onClick={pagar}
              disabled={fase !== 0 || !temItens || Boolean(validacao?.erro)}
            >
              {fase === 1 ? "A processar o pagamento…" : `Pagar ${euros(total)}`}
            </button>
          ) : eEquipa ? (
            <p className="nota-c">As contas da equipa não fazem compras. Entre com uma conta de cliente.</p>
          ) : (
            <Link to="/entrar" state={{ de: "/carrinho" }} className="botao botao--laranja botao--largo">
              Iniciar sessão para pagar
            </Link>
          )}

          <p className="nota-c">
            Modo de demonstração: o pagamento é simulado. Ao pagar, criamos o documento no Moloni
            automaticamente e confirmamos as marcações. A fatura em PDF não tem validade fiscal.
          </p>
        </aside>
      </div>
    );
  }

  const resumoTopo =
    fase === 2
      ? `Obrigado${user?.Cliente?.nome ? `, ${user.Cliente.nome.split(" ")[0]}` : ""}!`
      : [
          nProdutos ? `${plural(nProdutos, "produto", "produtos")} (${plural(carrinho.artigos, "artigo", "artigos")})` : null,
          marcacoes.length ? plural(marcacoes.length, "serviço PetCare", "serviços PetCare") : null,
        ]
          .filter(Boolean)
          .join(" e ") || "Sem artigos";

  return (
    <div className="site carrinho-pagina">
      <SiteCabecalho />
      <main className="carrinho">
        <div className="carrinho__topo">
          <div>
            <h1>{fase === 2 ? "Encomenda concluída" : "O seu carrinho"}</h1>
            <p>{resumoTopo}</p>
          </div>
          <Passos atual={fase} />
        </div>
        {conteudo}
      </main>
      <SiteRodape />
    </div>
  );
}
