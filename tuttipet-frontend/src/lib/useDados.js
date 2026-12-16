import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";

/** Vai buscar dados a uma rota do backend com a sessão atual. */
export function useDados(caminho) {
  const { pedido } = useAuth();
  const [estado, setEstado] = useState({ dados: null, erro: null, aCarregar: true });

  const carregar = useCallback(async () => {
    setEstado((e) => ({ ...e, aCarregar: true, erro: null }));
    try {
      setEstado({ dados: await pedido(caminho), erro: null, aCarregar: false });
    } catch (e) {
      setEstado({ dados: null, erro: e.message, aCarregar: false });
    }
  }, [pedido, caminho]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar();
  }, [carregar]);

  return { ...estado, recarregar: carregar };
}
