import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";

// Um só carrinho para produtos (PetShop) e marcações (PetCare), guardado no browser.
// Os preços aqui servem só para mostrar: o backend recalcula tudo no checkout.
const CHAVE = "tuttipet.carrinho";
const VAZIO = { produtos: [], marcacoes: [] };
const CarrinhoContext = createContext(null);

function ler() {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE));
    return { produtos: c?.produtos ?? [], marcacoes: c?.marcacoes ?? [] };
  } catch {
    return VAZIO;
  }
}

export function CarrinhoProvider({ children }) {
  const { user } = useAuth();
  const [carrinho, setCarrinho] = useState(ler);
  const [dono, setDono] = useState(user?.id ?? null);

  // Quando a conta muda (terminar sessão ou entrar com outra conta), o carrinho anterior
  // não passa para a conta nova. Entrar a partir de visitante mantém o carrinho.
  const idAtual = user?.id ?? null;
  if (idAtual !== dono) {
    setDono(idAtual);
    if (dono !== null) setCarrinho(VAZIO);
  }

  useEffect(() => {
    localStorage.setItem(CHAVE, JSON.stringify(carrinho));
  }, [carrinho]);

  /** produto: item de /api/catalog (tipo "produto") */
  const adicionarProduto = useCallback((produto, quantidade = 1) => {
    setCarrinho((c) => {
      const existe = c.produtos.find((p) => p.id === produto.id);
      const produtos = existe
        ? c.produtos.map((p) => (p.id === produto.id ? { ...p, quantidade: p.quantidade + quantidade } : p))
        : [
            ...c.produtos,
            {
              id: produto.id,
              nome: produto.nome,
              descricao: produto.descricao ?? null,
              referencia: produto.referencia,
              categoria: produto.categoria?.nome ?? null,
              imagem_url: produto.imagem_url,
              preco: produto.preco,
              preco_com_iva: produto.preco_com_iva,
              quantidade,
            },
          ];
      return { ...c, produtos };
    });
  }, []);

  const alterarQuantidade = useCallback((id, quantidade) => {
    setCarrinho((c) => ({
      ...c,
      produtos:
        quantidade < 1
          ? c.produtos.filter((p) => p.id !== id)
          : c.produtos.map((p) => (p.id === id ? { ...p, quantidade } : p)),
    }));
  }, []);

  const removerProduto = useCallback((id) => alterarQuantidade(id, 0), [alterarQuantidade]);

  /** marcacao: resposta de POST /api/bookings (+ animal escolhido no cartão de marcação) */
  const adicionarMarcacao = useCallback((marcacao) => {
    setCarrinho((c) => ({
      ...c,
      marcacoes: [...c.marcacoes.filter((m) => m.marcacao_id !== marcacao.marcacao_id), marcacao],
    }));
  }, []);

  const removerMarcacao = useCallback((id) => {
    setCarrinho((c) => ({ ...c, marcacoes: c.marcacoes.filter((m) => m.marcacao_id !== id) }));
  }, []);

  const esvaziar = useCallback(() => setCarrinho(VAZIO), []);

  const valor = useMemo(() => {
    const artigos = carrinho.produtos.reduce((s, p) => s + p.quantidade, 0);
    return {
      ...carrinho,
      artigos,
      totalItens: artigos + carrinho.marcacoes.length,
      vazio: !carrinho.produtos.length && !carrinho.marcacoes.length,
      adicionarProduto,
      alterarQuantidade,
      removerProduto,
      adicionarMarcacao,
      removerMarcacao,
      esvaziar,
    };
  }, [carrinho, adicionarProduto, alterarQuantidade, removerProduto, adicionarMarcacao, removerMarcacao, esvaziar]);

  return <CarrinhoContext.Provider value={valor}>{children}</CarrinhoContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCarrinho() {
  const ctx = useContext(CarrinhoContext);
  if (!ctx) throw new Error("useCarrinho tem de ser usado dentro de <CarrinhoProvider>.");
  return ctx;
}
