import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { dataCurta, euros } from "../../lib/formatar";
import { BotaoPdf, EstadoCarregamento, Etiqueta, LinhaEncomenda, LinhaMarcacao, Painel, TituloConta } from "./partes";
import { produtosDe, separarMarcacoes } from "../../lib/historico";
import { useFavoritos } from "../../carrinho/FavoritosContext";
import { useCarrinho } from "../../carrinho/CarrinhoContext";
import { usePublico } from "../../lib/usePublico";
import CartaoProduto from "../../components/CartaoProduto";
import coracaoVazio from "../../assets/favoritos/coracao-vazio.svg";

/* ---------------------------- Dados pessoais ---------------------------- */

const EDITAVEIS = [
  ["telemovel", "Telemóvel", "tel"],
  ["morada", "Morada", "text"],
  ["codigo_postal", "Código postal", "text"],
  ["cidade", "Cidade", "text"],
];

export function DadosPessoais() {
  const { user, pedido, recarregarPerfil } = useAuth();
  const cliente = user?.Cliente ?? {};
  const [dados, setDados] = useState(() => Object.fromEntries(EDITAVEIS.map(([k]) => [k, cliente[k] ?? ""])));
  const [estado, setEstado] = useState({ tipo: "", texto: "" });

  async function guardar(e) {
    e.preventDefault();
    setEstado({ tipo: "a-guardar", texto: "" });
    try {
      await pedido("/api/client/profile", { method: "PATCH", body: dados });
      await recarregarPerfil();
      setEstado({ tipo: "ok", texto: "Dados atualizados." });
    } catch (err) {
      setEstado({ tipo: "erro", texto: err.message });
    }
  }

  return (
    <>
      <TituloConta titulo="Dados pessoais" descricao="Usados nas entregas, nas marcações ao domicílio e nas faturas." />
      <Painel>
        <form className="formulario-conta" onSubmit={guardar}>
          {/* Nome, e-mail e NIF estão no SAP e no Moloni: só a equipa os pode alterar */}
          <label className="campo-conta">
            <span>Nome</span>
            <input value={cliente.nome ?? ""} disabled />
          </label>
          <label className="campo-conta">
            <span>E-mail</span>
            <input value={cliente.email ?? user?.email ?? ""} disabled />
          </label>
          <label className="campo-conta">
            <span>NIF</span>
            <input value={cliente.nif ?? ""} disabled />
          </label>
          {EDITAVEIS.map(([campo, rotulo, tipo]) => (
            <label key={campo} className="campo-conta">
              <span>{rotulo}</span>
              <input
                type={tipo}
                value={dados[campo]}
                onChange={(e) => setDados((d) => ({ ...d, [campo]: e.target.value }))}
              />
            </label>
          ))}
          <p className="formulario-conta__nota">
            Para alterar o nome, o e-mail ou o NIF, contacte a TuttiPet (são usados na faturação).
          </p>
          <div className="formulario-conta__acoes">
            {estado.texto && (
              <span className={`formulario-conta__estado formulario-conta__estado--${estado.tipo}`} role="status">
                {estado.texto}
              </span>
            )}
            <button type="submit" className="botao botao--laranja botao--medio" disabled={estado.tipo === "a-guardar"}>
              {estado.tipo === "a-guardar" ? "A guardar…" : "Guardar alterações"}
            </button>
          </div>
        </form>
      </Painel>
    </>
  );
}

/* ---------------------------- Encomendas ---------------------------- */

export function Encomendas() {
  const { historico } = useOutletContext();
  const encomendas = (historico.dados?.faturas ?? []).filter((f) => produtosDe(f).length);
  return (
    <>
      <TituloConta titulo="Encomendas" descricao="Os produtos que comprou na PetShop." />
      <Painel>
        <EstadoCarregamento {...historico} vazio={!encomendas.length} mensagemVazio="Ainda não fez encomendas.">
          <ul className="linhas">
            {encomendas.map((f) => (
              <LinhaEncomenda key={f.fatura_id} f={f}>
                <ul className="encomenda__produtos">
                  {produtosDe(f).map((i, n) => (
                    <li key={n}>
                      {i.quantidade} × {i.Produto.nome} <span>{euros(i.preco_unitario * i.quantidade)}</span>
                    </li>
                  ))}
                </ul>
              </LinhaEncomenda>
            ))}
          </ul>
        </EstadoCarregamento>
      </Painel>
    </>
  );
}

/* ---------------------------- Marcações ---------------------------- */

export function MarcacoesConta() {
  const { historico } = useOutletContext();
  const { futuras, passadas } = separarMarcacoes(historico.dados?.marcacoes);

  return (
    <>
      <TituloConta
        titulo="Marcações"
        descricao="Banhos, tosquias, passeios e pet sitting."
        acao={
          <Link to="/#petcare" className="botao botao--laranja botao--medio">
            Nova marcação
          </Link>
        }
      />
      <div className="conta__duplo">
        <Painel titulo="Próximas" rodape="Receberá um lembrete automático antes de cada marcação.">
          <EstadoCarregamento {...historico} vazio={!futuras.length} mensagemVazio="Não tem marcações agendadas.">
            <ul className="linhas">
              {futuras.map((m) => (
                <LinhaMarcacao key={m.marcacao_id} m={m} />
              ))}
            </ul>
          </EstadoCarregamento>
        </Painel>
        <Painel titulo="Anteriores">
          <EstadoCarregamento
            {...historico}
            vazio={!passadas.length}
            mensagemVazio="Ainda não tem marcações anteriores."
          >
            <ul className="linhas">
              {passadas.map((m) => (
                <LinhaMarcacao key={m.marcacao_id} m={m} />
              ))}
            </ul>
          </EstadoCarregamento>
        </Painel>
      </div>
    </>
  );
}

/* ---------------------------- Faturas ---------------------------- */

export function Faturas() {
  const { historico } = useOutletContext();
  const faturas = historico.dados?.faturas ?? [];
  return (
    <>
      <TituloConta titulo="Faturas" descricao="Faturas de demonstração dos seus produtos e serviços, sem validade fiscal." />
      <Painel>
        <EstadoCarregamento {...historico} vazio={!faturas.length} mensagemVazio="Ainda não tem faturas.">
          <ul className="linhas">
            {faturas.map((f) => (
              <li key={f.fatura_id}>
                <div className="linha">
                  <span className="linha__texto">
                    <strong>{f.numero_documento ?? "Fatura em emissão"}</strong>
                    <span>
                      {dataCurta(f.data_emissao)} · {f.metodo_pagamento ?? "—"} · {euros(f.valor_total)}
                    </span>
                  </span>
                  <span className="linha__direita">
                    <Etiqueta cor={f.estado_pagamento === "pago" ? "verde" : "laranja"}>
                      {f.estado_pagamento === "pago" ? "Paga" : "Pagamento falhado"}
                    </Etiqueta>
                    <BotaoPdf fatura={f} />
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

/* ---------------------------- Favoritos ---------------------------- */

export function Favoritos() {
  const { favoritos } = useFavoritos();
  const { adicionarProduto } = useCarrinho();
  const catalogo = usePublico("/api/catalog?tipo=produto");
  const [adicionados, setAdicionados] = useState(false);

  // Preço e stock atualizados a partir do catálogo; produtos que saíram do catálogo continuam visíveis
  const atuais = Object.fromEntries((catalogo.dados?.itens ?? []).map((p) => [p.id, p]));
  const lista = favoritos.map((f) => atuais[f.id] ?? { ...f, esgotado: true, stock_disponivel: 0 });
  const disponiveis = lista.filter((p) => !p.esgotado);

  if (!lista.length) {
    return (
      <div className="favoritos-vazio">
        <span className="favoritos-vazio__circulo">
          <img src={coracaoVazio} alt="" width="56" height="56" />
        </span>
        <h1>Ainda não tem favoritos</h1>
        <p>Toque no coração de qualquer produto para o guardar aqui e encontrá-lo mais tarde.</p>
        <div className="favoritos-vazio__botoes">
          <Link to="/loja" className="botao botao--laranja">
            Explorar a loja
          </Link>
          <Link to="/#sugestoes" className="botao botao--contorno-verde">
            Ver os mais vendidos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <TituloConta
        titulo="Os meus favoritos"
        descricao={`${lista.length} ${lista.length === 1 ? "produto guardado" : "produtos guardados"}`}
        acao={
          <button
            type="button"
            className="botao botao--laranja botao--medio"
            disabled={!disponiveis.length || adicionados}
            onClick={() => {
              disponiveis.forEach((p) => adicionarProduto(p));
              setAdicionados(true);
            }}
          >
            {adicionados ? "Adicionados ao carrinho ✓" : "Adicionar tudo ao carrinho"}
          </button>
        }
      />
      <ul className="grelha-produtos favoritos__grelha">
        {lista.map((p) => (
          <CartaoProduto key={p.id} produto={p} />
        ))}
      </ul>
    </>
  );
}
