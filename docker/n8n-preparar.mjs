// Prepara o n8n do Docker na primeira vez: cria as credenciais e importa os workflows de /n8n.
// Os workflows ficam SEMPRE desativados. Nas vezes seguintes não faz nada, para não apagar
// o que já foi alterado no n8n.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const MARCA = "/home/node/.n8n/.tuttipet-preparado";
const ORIGEM = "/tuttipet/workflows";
const TEMP = "/tmp/tuttipet";

if (existsSync(MARCA)) {
  console.log("n8n já preparado, nada a fazer.");
  process.exit(0);
}

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Falta SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY em backend/.env");
  process.exit(1);
}

// Os ids são os que os workflows já usam, para não ser preciso escolher a credencial em cada nó.
const credenciais = [
  {
    id: "r5sQVCIxkieqrCLs",
    name: "Supabase account",
    type: "supabaseApi",
    data: { host: SUPABASE_URL, serviceRole: SUPABASE_SERVICE_ROLE_KEY },
  },
  {
    // Fica vazia: o utilizador e a password do SAP preenchem-se no n8n.
    id: "RhHQVS50FoWD6wid",
    name: "SAP S/4HANA",
    type: "httpBasicAuth",
    data: { user: "", password: "" },
  },
];

mkdirSync(`${TEMP}/workflows`, { recursive: true });
try {
  writeFileSync(`${TEMP}/credenciais.json`, JSON.stringify(credenciais), { mode: 0o600 });
  execFileSync("n8n", ["import:credentials", `--input=${TEMP}/credenciais.json`], { stdio: "inherit" });

  for (const ficheiro of readdirSync(ORIGEM).filter((f) => f.endsWith(".json"))) {
    const workflow = JSON.parse(readFileSync(`${ORIGEM}/${ficheiro}`, "utf8"));
    writeFileSync(`${TEMP}/workflows/${ficheiro}`, JSON.stringify({ ...workflow, active: false }));
  }
  execFileSync("n8n", ["import:workflow", "--separate", `--input=${TEMP}/workflows`], { stdio: "inherit" });

  writeFileSync(MARCA, new Date().toISOString());
  console.log("n8n preparado: workflows importados e desativados.");
} finally {
  rmSync(TEMP, { recursive: true, force: true });
}
