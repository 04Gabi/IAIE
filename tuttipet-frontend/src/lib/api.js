// Pedidos ao backend (Express). Em desenvolvimento, o Vite reencaminha /api para a porta 4000.
const BASE = import.meta.env.VITE_API_URL ?? "";

export class ApiError extends Error {
  constructor(status, message, detalhes) {
    super(message);
    this.status = status;
    this.detalhes = detalhes;
  }
}

export async function api(caminho, { token, method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${caminho}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Não foi possível contactar o servidor. O backend está a correr?");
  }

  if (res.ok && res.headers.get("Content-Type")?.startsWith("application/pdf")) return res.blob();

  const dados = await res.json().catch(() => null);
  // Sem resposta JSON e 502/503/504: é o proxy do Vite a dizer que o backend não está a correr
  if (!dados && [502, 503, 504].includes(res.status)) {
    throw new ApiError(0, "Não foi possível contactar o servidor. O backend está a correr?");
  }
  if (!res.ok) {
    throw new ApiError(res.status, dados?.erro ?? dados?.message ?? `Erro ${res.status}`, dados);
  }
  return dados;
}
