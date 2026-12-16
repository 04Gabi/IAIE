import { useEffect, useState } from "react";

/** Hora atual, atualizada a cada `intervalo` ms (para prazos e contagens). */
export function useAgora(intervalo = 30000) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), intervalo);
    return () => clearInterval(id);
  }, [intervalo]);
  return agora;
}
