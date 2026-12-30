// Códigos postais (UC1.1): consulta a API pública geoapi.pt e devolve a cidade.
import { Router } from "express";
import { badGateway, badRequest, notFound } from "../lib/errors.js";
import { registarLog } from "../lib/logs.js";

const router = Router();

/** GET /api/postal-codes/4800-058  ->  { codigo_postal, cidade, concelho, distrito } */
router.get("/:codigo", async (req, res) => {
  const codigo = req.params.codigo;
  if (!/^\d{4}-\d{3}$/.test(codigo)) throw badRequest("Código postal inválido. Formato 0000-000.");

  let dados;
  try {
    const resposta = await fetch(`https://json.geoapi.pt/cp/${codigo}`, { signal: AbortSignal.timeout(5000) });
    if (resposta.status === 404) throw notFound("Este código postal não existe.");
    if (!resposta.ok) throw new Error(`geoapi.pt devolveu HTTP ${resposta.status}`);
    dados = await resposta.json();
  } catch (e) {
    if (e.status === 404) throw e;
    // A geoapi.pt falhou: fica nos logs (UC5.3) e o cliente escreve a cidade à mão
    await registarLog({
      operacao: "codigo-postal",
      sistema: "geoapi",
      estado: "erro",
      payload: { codigo },
      mensagem_erro: e.message,
    });
    throw badGateway("Não foi possível consultar o código postal.");
  }

  res.json({
    codigo_postal: codigo,
    cidade: dados.Localidade || dados.Concelho || "",
    concelho: dados.Concelho || "",
    distrito: dados.Distrito || "",
  });
});

export default router;