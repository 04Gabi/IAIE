import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { paginaInicialDe } from "./perfis";

/**
 * Só deixa entrar os perfis indicados.
 * - Sem sessão: vai para /entrar (e volta aqui depois do login).
 * - Com sessão mas outro perfil: vai para a sua própria área.
 * Isto organiza o site; quem garante a segurança dos dados é o backend (requireRole).
 */
export default function RotaProtegida({ perfis, children }) {
  const { pronto, user, role } = useAuth();
  const location = useLocation();

  if (!pronto) return <div className="a-carregar">A carregar…</div>;
  if (!user) return <Navigate to="/entrar" replace state={{ de: location.pathname }} />;
  if (!perfis.includes(role)) return <Navigate to={paginaInicialDe(role)} replace />;
  return children;
}
