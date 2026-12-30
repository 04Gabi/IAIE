// Erro HTTP com código de estado; o errorHandler converte-o em JSON.
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new HttpError(400, msg, details);
export const unauthorized = (msg = "Sessão inválida ou expirada.") => new HttpError(401, msg);
export const forbidden = (msg = "Sem permissões para esta operação.") => new HttpError(403, msg);
export const notFound = (msg = "Recurso não encontrado.") => new HttpError(404, msg);
export const conflict = (msg, details) => new HttpError(409, msg, details);
export const badGateway = (msg, details) => new HttpError(502, msg, details);

// Erro do Supabase Auth: sem resposta (sem status ou 0), 5xx e 429 são falhas passageiras
// e dão 503. Com 401 o site terminaria a sessão do cliente sem razão.
export function erroSessao(error, msg) {
  const passageiro = !error.status || error.status >= 500 || error.status === 429;
  return passageiro ? new HttpError(503, "Serviço de autenticação indisponível. Tenta novamente.") : unauthorized(msg);
}

// Lança HttpError 500 se uma chamada ao Supabase devolveu erro.
export function check({ data, error }, context = "Supabase") {
  if (error) {
    const e = new HttpError(500, `${context}: ${error.message}`);
    e.cause = error;
    throw e;
  }
  return data;
}

// Validação simples de campos obrigatórios no body.
export function requireFields(body, fields) {
  const missing = fields.filter(
    (f) => body?.[f] === undefined || body?.[f] === null || String(body[f]).trim() === ""
  );
  if (missing.length) {
    throw badRequest(`Campos obrigatórios em falta: ${missing.join(", ")}`, { missing });
  }
}
