import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useCarrinho } from "../carrinho/CarrinhoContext";
import { euros } from "../lib/formatar";
import { embalagemDe, fotoProduto, marcaDe } from "../lib/fotosProdutos";
import logoPata from "../assets/home/logo-pata.svg";

/** Cartão de um produto do catálogo (/api/catalog), como nos mockups da PetShop. */
export default function CartaoProduto({ produto }) {
  const { eEquipa } = useAuth();
  const { adicionarProduto, produtos } = useCarrinho();
  const [adicionado, setAdicionado] = useState(false);

  useEffect(() => {
    if (!adicionado) return;
    const id = setTimeout(() => setAdicionado(false), 1500);
    return () => clearTimeout(id);
  }, [adicionado]);

  const noCarrinho = produtos.find((p) => p.id === produto.id)?.quantidade ?? 0;
  const semStock = produto.esgotado || noCarrinho >= produto.stock_disponivel;
  const foto = fotoProduto(produto);
  const marca = marcaDe(produto) ?? foto?.marca ?? produto.categoria?.nome ?? "TuttiPet";

  return (
    <li className="produto">
      {produto.imagem_url ? (
        <div className="produto__foto">
          <img src={produto.imagem_url} alt="" />
        </div>
      ) : foto ? (
        <div className="produto__foto recorte recorte--creme">
          <img src={foto.img} alt="" className={`recorte__img ${foto.imgClass}`} />
        </div>
      ) : (
        <div className="produto__foto produto__foto--vazia">
          <img src={logoPata} alt="" />
        </div>
      )}
      <span className="produto__marca">{marca}</span>
      <strong className="produto__nome">{produto.nome}</strong>
      <span className="produto__detalhe">
        {produto.esgotado
          ? "Esgotado"
          : produto.stock_disponivel <= 5
            ? `Últimas ${produto.stock_disponivel} unidades`
            : (embalagemDe(produto.nome) ?? foto?.detalhe ?? `Ref. ${produto.referencia ?? "—"}`)}
      </span>
      <span className="produto__preco">{euros(produto.preco_com_iva)}</span>
      {!eEquipa && (
        <button
          type="button"
          className="botao botao--laranja botao--compacto botao--largo"
          disabled={semStock}
          onClick={() => {
            adicionarProduto(produto);
            setAdicionado(true);
          }}
        >
          {produto.esgotado ? "Esgotado" : semStock ? "Sem mais stock" : adicionado ? "Adicionado ✓" : "Adicionar"}
        </button>
      )}
    </li>
  );
}
