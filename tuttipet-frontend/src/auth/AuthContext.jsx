import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "../lib/api";
import { PERFIS_EQUIPA } from "./perfis";

const CHAVE = "tuttipet.sessao";
const AuthContext = createContext(null);

// "Manter sessão iniciada" guarda no localStorage; caso contrário só dura até fechar o separador.
function lerGuardada() {
  for (const armazem of [localStorage, sessionStorage]) {
    const bruto = armazem.getItem(CHAVE);
    if (bruto) {
      try {
        return { sessao: JSON.parse(bruto), persistente: armazem === localStorage };
      } catch {
        armazem.removeItem(CHAVE);
      }
    }
  }
  return { sessao: null, persistente: false };
}

function guardar(sessao, persistente) {
  localStorage.removeItem(CHAVE);
  sessionStorage.removeItem(CHAVE);
  if (sessao) (persistente ? localStorage : sessionStorage).setItem(CHAVE, JSON.stringify(sessao));
}

// Só estas respostas querem dizer que a sessão já não serve. Uma falha de rede (0)
// ou do servidor (5xx) é passageira e não pode obrigar o cliente a entrar outra vez.
const sessaoRecusada = (e) => e.status === 401 || e.status === 403;

export function AuthProvider({ children }) {
  const [sessao, setSessao] = useState(() => lerGuardada().sessao);
  const [pronto, setPronto] = useState(false);
  const persistenteRef = useRef(lerGuardada().persistente);
  const sessaoRef = useRef(sessao);

  const definirSessao = useCallback((nova, persistente = persistenteRef.current) => {
    persistenteRef.current = persistente;
    sessaoRef.current = nova;
    guardar(nova, persistente);
    setSessao(nova);
  }, []);

  const terminarSessao = useCallback(() => definirSessao(null, false), [definirSessao]);

  const renovar = useCallback(async () => {
    const atual = sessaoRef.current;
    if (!atual?.refresh_token) throw new ApiError(401, "Sessão expirada.");
    const nova = await api("/api/auth/refresh", { method: "POST", body: { refresh_token: atual.refresh_token } });
    definirSessao(nova);
    return nova;
  }, [definirSessao]);

  // Pedido autenticado: se o token tiver expirado, renova uma vez e repete.
  const pedido = useCallback(
    async (caminho, opcoes = {}) => {
      try {
        return await api(caminho, { ...opcoes, token: sessaoRef.current?.access_token });
      } catch (e) {
        if (e.status !== 401 || !sessaoRef.current) throw e;
        try {
          const nova = await renovar();
          return await api(caminho, { ...opcoes, token: nova.access_token });
        } catch (e2) {
          if (e2.status === 401) terminarSessao();
          throw e2;
        }
      }
    },
    [renovar, terminarSessao]
  );

  // Ao abrir o site, confirma no backend que a sessão guardada ainda é válida
  // e vai buscar o perfil atual (o role pode ter mudado entretanto).
  useEffect(() => {
    let ativo = true;
    (async () => {
      if (sessaoRef.current) {
        try {
          const user = await pedido("/api/auth/me");
          if (ativo) definirSessao({ ...sessaoRef.current, user: { ...sessaoRef.current.user, ...user } });
        } catch (e) {
          if (ativo && sessaoRecusada(e)) terminarSessao();
        }
      }
      if (ativo) setPronto(true);
    })();
    return () => {
      ativo = false;
    };
  }, [pedido, definirSessao, terminarSessao]);

  // Volta a pedir o perfil ao backend (ex: depois de o cliente alterar os seus dados)
  const recarregarPerfil = useCallback(async () => {
    const user = await pedido("/api/auth/me");
    if (sessaoRef.current) definirSessao({ ...sessaoRef.current, user: { ...sessaoRef.current.user, ...user } });
  }, [pedido, definirSessao]);

  const iniciarSessao = useCallback(
    async (email, password, manterSessao) => {
      const nova = await api("/api/auth/signin", { method: "POST", body: { email, password } });
      definirSessao(nova, manterSessao);
      return nova.user;
    },
    [definirSessao]
  );

  // RF01: o backend cria a conta (Supabase + WF1 Moloni/SAP) e devolve logo a sessão
  const registar = useCallback(
    async (dados) => {
      const nova = await api("/api/auth/signup", { method: "POST", body: dados });
      definirSessao(
        { access_token: nova.access_token, refresh_token: nova.refresh_token, expires_at: nova.expires_at, user: nova.user },
        true
      );
      return nova;
    },
    [definirSessao]
  );

  const valor = useMemo(() => {
    const user = sessao?.user ?? null;
    return {
      pronto,
      user,
      role: user?.role ?? null,
      eCliente: user?.role === "cliente",
      eEquipa: PERFIS_EQUIPA.includes(user?.role),
      iniciarSessao,
      registar,
      terminarSessao,
      recarregarPerfil,
      pedido,
    };
  }, [sessao, pronto, iniciarSessao, registar, terminarSessao, recarregarPerfil, pedido]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth tem de ser usado dentro de <AuthProvider>.");
  return ctx;
}
