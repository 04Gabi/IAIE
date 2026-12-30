// Módulo 1 - Registo e autenticação (UC1.1 registo, UC1.2 login)
import { Router } from "express";
import { authClient, db } from "../lib/supabase.js";
import { badRequest, check, conflict, erroSessao, requireFields, unauthorized } from "../lib/errors.js";
import { validarNIF } from "../lib/nif.js";
import { chamarWebhook } from "../lib/n8n.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

async function perfilDe(userId) {
  return check(
    await db
      .from("Perfil")
      .select("role, cliente_id, cod_func, Cliente(nome, email, nif, morada, telemovel)")
      .eq("user_id", userId)
      .maybeSingle(),
    "Perfil"
  );
}

function respostaSessao(session, perfil) {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    user: { id: session.user.id, email: session.user.email, ...perfil },
  };
}

/**
 * POST /api/auth/signup
 * body: { nome, email, password, nif, morada, telemovel, codigo_postal?, cidade? }
 * 1. valida campos e NIF  2. verifica duplicados no Supabase
 * 3. cria utilizador no Supabase Auth  4. WF1 (n8n) cria cliente no Moloni + SAP e grava Cliente
 * 5. cria Perfil(role=cliente)  6. devolve sessão. Se o passo 4 falhar, desfaz o passo 3.
 */
router.post("/signup", async (req, res) => {
  const b = req.body ?? {};
  requireFields(b, ["nome", "email", "password", "nif", "codigo_postal", "cidade"]);
  const email = String(b.email).trim().toLowerCase();
  const nif = String(b.nif).trim();

  if (!/^[^\s@,()]+@[^\s@,()]+\.[^\s@,()]+$/.test(email)) throw badRequest("Email inválido.", { campo: "email" });
  if (!validarNIF(nif)) throw badRequest("NIF inválido. Verifica os 9 dígitos.", { campo: "nif" });
  if (String(b.password).length < 8) throw badRequest("A password deve ter pelo menos 8 caracteres.", { campo: "password" });

  const existentes = check(
    await db.from("Cliente").select("email, nif").or(`email.eq.${email},nif.eq.${nif}`),
    "Cliente"
  );
  if (existentes.length) {
    const campo = existentes.some((c) => c.nif === nif) ? "nif" : "email";
    throw conflict(`Já existe um cliente com este ${campo === "nif" ? "NIF" : "email"}.`, { campo });
  }

  const { data: criado, error: erroAuth } = await db.auth.admin.createUser({
    email,
    password: b.password,
    email_confirm: true,
    user_metadata: { nome: b.nome },
  });
  if (erroAuth) throw conflict(`Não foi possível criar a conta: ${erroAuth.message}`);
  const userId = criado.user.id;

  let sync;
  try {
    // WF1 - Registo e Sincronizacao Cliente: Moloni + SAP + insert em "Cliente".
    // cliente_id = id do Supabase Auth, para ligar as duas tabelas.
    sync = await chamarWebhook("registar-cliente", {
      cliente_id: userId,
      nome: String(b.nome).trim(),
      email,
      nif,
      morada: b.morada ?? "",
      telemovel: b.telemovel ?? "",
      codigo_postal: b.codigo_postal,
      cidade: b.cidade,
    });

    check(
      await db.from("Perfil").insert({ user_id: userId, role: "cliente", cliente_id: userId }),
      "Perfil"
    );
  } catch (e) {
    // Compensação: não deixar uma conta Auth órfã sem Cliente.
    await db.from("Cliente").delete().eq("cliente_id", userId);
    await db.auth.admin.deleteUser(userId);
    throw e;
  }

  const { data: login, error: erroLogin } = await authClient.auth.signInWithPassword({ email, password: b.password });
  if (erroLogin) throw unauthorized(erroLogin.message);

  res.status(201).json({
    mensagem: "Conta criada e sincronizada com SAP e Moloni.",
    integracoes: { sap_bp_id: sync?.sap_bp_id ?? null, moloni_customer_id: sync?.moloni_customer_id ?? null },
    ...respostaSessao(login.session, await perfilDe(userId)),
  });
});

/** POST /api/auth/signin  body: { email, password } */
router.post("/signin", async (req, res) => {
  requireFields(req.body, ["email", "password"]);
  const { data, error } = await authClient.auth.signInWithPassword({
    email: String(req.body.email).trim().toLowerCase(),
    password: req.body.password,
  });
  if (error) throw erroSessao(error, "Email ou password incorretos.");

  const perfil = await perfilDe(data.user.id);
  if (!perfil) throw unauthorized("Conta sem perfil na Tutti Pet. Contacta o administrador.");
  res.json(respostaSessao(data.session, perfil));
});

/** POST /api/auth/refresh  body: { refresh_token } */
router.post("/refresh", async (req, res) => {
  requireFields(req.body, ["refresh_token"]);
  const { data, error } = await authClient.auth.refreshSession({ refresh_token: req.body.refresh_token });
  if (error) throw erroSessao(error);
  res.json(respostaSessao(data.session, await perfilDe(data.user.id)));
});

/** GET /api/auth/me */
router.get("/me", requireAuth, async (req, res) => {
  res.json({ id: req.user.id, email: req.user.email, ...(await perfilDe(req.user.id)) });
});

export default router;
