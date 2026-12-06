import { app } from "./app.js";
import { config } from "./config.js";
import { expirarMarcacoesPendentes } from "./lib/marcacoes.js";

app.listen(config.port, () => {
  console.log(`🐾 Tutti Pet API em http://localhost:${config.port}/api (health: /api/health)`);
});

// Liberta reservas de marcações não pagas (UC2.1) - a cada minuto.
setInterval(expirarMarcacoesPendentes, 60 * 1000).unref();
expirarMarcacoesPendentes();
