import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";

// O backend ainda não guarda favoritos: ficam neste browser, separados por conta
// ({ [conta]: [produto, …] }). Quem não tem sessão iniciada usa a lista "visitante".
const CHAVE = "tuttipet-favoritos";

function lerGuardados() {
  try {
    const f = JSON.parse(localStorage.getItem(CHAVE));
    return f && typeof f === "object" ? f : {};
  } catch {
    return {};
  }
}

// Só o necessário para mostrar o cartão; preço e stock atualizam-se com o catálogo
const resumo = (p) => ({
  id: p.id,
  nome: p.nome,
  descricao: p.descricao,
  referencia: p.referencia,
  imagem_url: p.imagem_url,
  categoria: p.categoria,
  preco_com_iva: p.preco_com_iva,
  stock_disponivel: p.stock_disponivel,
  esgotado: p.esgotado,
});

const FavoritosContext = createContext(null);

export function FavoritosProvider({ children }) {
  const { user } = useAuth();
  const conta = user?.id ?? user?.email ?? "visitante";
  const [todos, setTodos] = useState(lerGuardados);

  useEffect(() => {
    localStorage.setItem(CHAVE, JSON.stringify(todos));
  }, [todos]);

  const lista = useMemo(() => todos[conta] ?? [], [todos, conta]);

  const alternar = useCallback(
    (produto) =>
      setTodos((t) => {
        const atual = t[conta] ?? [];
        const existe = atual.some((p) => p.id === produto.id);
        return { ...t, [conta]: existe ? atual.filter((p) => p.id !== produto.id) : [resumo(produto), ...atual] };
      }),
    [conta],
  );

  const valor = useMemo(
    () => ({ favoritos: lista, eFavorito: (id) => lista.some((p) => p.id === id), alternar }),
    [lista, alternar],
  );

  return <FavoritosContext.Provider value={valor}>{children}</FavoritosContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFavoritos() {
  const ctx = useContext(FavoritosContext);
  if (!ctx) throw new Error("useFavoritos tem de estar dentro de <FavoritosProvider>");
  return ctx;
}
