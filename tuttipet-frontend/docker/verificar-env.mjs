// Para a compilação com uma mensagem clara se faltarem variáveis: sem elas o site abre em branco.
import { loadEnv } from "vite";

const env = loadEnv("production", process.cwd(), "VITE_");
const emFalta = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY", "VITE_GEMINI_API_KEY"].filter((n) => !env[n]);

if (emFalta.length) {
  console.error(`\nFalta preencher em tuttipet-frontend/.env: ${emFalta.join(", ")}\n`);
  process.exit(1);
}
