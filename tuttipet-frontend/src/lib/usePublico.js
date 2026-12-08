import { useEffect, useState } from "react";
import { api } from "./api";

/** Pedido público ao backend (sem sessão), ex: o catálogo. */
export function usePublico(caminho) {
  const [estado, setEstado] = useState({ caminho: null, dados: null, erro: null });

  useEffect(() => {
    let ativo = true;
    api(caminho)
      .then((dados) => ativo && setEstado({ caminho, dados, erro: null }))
      .catch((e) => ativo && setEstado({ caminho, dados: null, erro: e.message }));
    return () => {
      ativo = false;
    };
  }, [caminho]);

  // Enquanto o pedido do caminho atual não chega, está "a carregar"
  const aCarregar = estado.caminho !== caminho;
  return { dados: aCarregar ? null : estado.dados, erro: aCarregar ? null : estado.erro, aCarregar };
}
