import { db } from "../lib/supabase.js";
import { check, erroSessao, forbidden, unauthorized } from "../lib/errors.js";

// Valida o token "Authorization: Bearer <access_token>" emitido pelo Supabase Auth
// e coloca em req.user: { id, email, role, cliente_id, cod_func }.
export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw unauthorized("Falta o token de sessão (Authorization: Bearer ...).");

  const { data, error } = await db.auth.getUser(token);
  if (error) throw erroSessao(error);
  if (!data?.user) throw unauthorized();

  const perfil = check(
    await db.from("Perfil").select("role, cliente_id, cod_func").eq("user_id", data.user.id).maybeSingle(),
    "Perfil"
  );
  if (!perfil) throw forbidden("Utilizador sem perfil associado na Tutti Pet.");

  req.user = { id: data.user.id, email: data.user.email, ...perfil };
  next();
}

// Hierarquia: admin pode tudo o que o gestor pode, gestor tudo o que o funcionário pode.
const NIVEL = { cliente: 0, funcionario: 1, gestor: 2, admin: 3 };

export function requireRole(...roles) {
  return (req, _res, next) => {
    const nivel = NIVEL[req.user?.role] ?? -1;
    const permitido = roles.some((r) => (r === "cliente" ? req.user?.role === "cliente" : nivel >= NIVEL[r]));
    if (!permitido) throw forbidden();
    next();
  };
}
