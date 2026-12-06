// Painel do funcionário (UC3.1). A mudança de estado está em bookings.js (UC3.2).
import { Router } from "express";
import { db } from "../lib/supabase.js";
import { badRequest, check } from "../lib/errors.js";
import { SELECT_MARCACAO } from "../lib/marcacoes.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("funcionario"));

/**
 * GET /api/staff/schedule?de=YYYY-MM-DD&ate=YYYY-MM-DD&cod_func=<uuid (só gestor)>
 * Por omissão devolve os próximos 7 dias do funcionário autenticado.
 */
router.get("/schedule", async (req, res) => {
  const codFunc = req.user.role === "funcionario" ? req.user.cod_func : req.query.cod_func || req.user.cod_func;
  if (!codFunc && req.user.role === "funcionario") throw badRequest("Utilizador sem cod_func associado no Perfil.");

  const de = req.query.de ? new Date(req.query.de) : new Date(new Date().setHours(0, 0, 0, 0));
  const ate = req.query.ate ? new Date(`${req.query.ate}T23:59:59`) : new Date(de.getTime() + 7 * 86400000);

  let q = db
    .from("Marcacao")
    .select(SELECT_MARCACAO)
    .in("estado", ["confirmada", "em_curso", "concluida"])
    .gte("data_hora", de.toISOString())
    .lte("data_hora", ate.toISOString())
    .order("data_hora");
  if (codFunc) q = q.eq("cod_func", codFunc);

  res.json(check(await q, "Marcacao"));
});

export default router;
