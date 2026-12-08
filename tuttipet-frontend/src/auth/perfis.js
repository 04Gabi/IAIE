// Perfis definidos na tabela "Perfil" (database/002_backend.sql) e no middleware do backend.
export const PERFIS_EQUIPA = ["funcionario", "gestor", "admin"];

// Mesma hierarquia do backend: admin ⊃ gestor ⊃ funcionário. O cliente é um perfil à parte.
const NIVEL = { funcionario: 1, gestor: 2, admin: 3 };

export function temNivel(role, minimo) {
  return (NIVEL[role] ?? 0) >= NIVEL[minimo];
}

export const NOME_PERFIL = {
  cliente: "Cliente",
  funcionario: "Funcionário",
  gestor: "Gestor",
  admin: "Administrador",
};

// Página para onde cada perfil vai depois de iniciar sessão
export function paginaInicialDe(role) {
  if (role === "cliente") return "/conta";
  if (PERFIS_EQUIPA.includes(role)) return "/gestao";
  return "/";
}
