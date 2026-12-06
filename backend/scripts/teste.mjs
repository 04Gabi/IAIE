// Dados e contas de TESTE no Supabase.
//
//   node scripts/teste.mjs dados          -> categorias, armazém, fornecedor, produtos, stock, serviços, funcionários
//   node scripts/teste.mjs contas         -> contas admin / gestor / funcionário / cliente (passwords em .contas-teste.local.json)
//   node scripts/teste.mjs apagar-contas  -> apaga as contas de teste e tudo o que o cliente de teste criou
//   node scripts/teste.mjs apagar-dados   -> apaga os dados de teste (correr depois de apagar-contas)
//
// Todos os registos de teste usam IDs fixos começados por 7e570000 (ou emails @tuttipet.test),
// por isso podem ser apagados sem tocar em dados reais.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const FICHEIRO_CONTAS = new URL("../.contas-teste.local.json", import.meta.url);
const id = (n) => `7e570000-0000-4000-8000-${String(n).padStart(12, "0")}`;

async function ok(promessa, contexto) {
  const { data, error } = await promessa;
  if (error) throw new Error(`${contexto}: ${error.message}`);
  return data;
}

const CATEGORIAS = [
  { categoria_id: id(1), nome_categoria: "Alimentação", tipo_categoria: "Produto" },
  { categoria_id: id(2), nome_categoria: "Brinquedos", tipo_categoria: "Produto" },
  { categoria_id: id(3), nome_categoria: "Higiene", tipo_categoria: "Produto" },
];
const ARMAZEM = { armazem_id: id(10), nome_armazem: "Armazém Braga (teste)", localizacao: "Braga" };
const FORNECEDOR = { fornecedor_id: id(20), nome: "PetFood Distribuição (teste)", nif: "999999990", email: "fornecedor@tuttipet.test" };
// preço SEM IVA; stock no armazém de teste
const PRODUTOS = [
  [31, "Ração Cão Adulto 3kg", "TESTE-001", 18.5, 5, 1, 25],
  [32, "Ração Gato Esterilizado 2kg", "TESTE-002", 15.9, 5, 1, 3], // abaixo do mínimo -> alerta
  [33, "Biscoitos Dentários", "TESTE-003", 5.2, 10, 1, 40],
  [34, "Bola Mordedora", "TESTE-004", 6.5, 3, 2, 12],
  [35, "Arranhador para Gato", "TESTE-005", 24.9, 2, 2, 0], // esgotado
  [36, "Champô Pelo Sensível", "TESTE-006", 8.75, 4, 3, 8],
];
const SERVICOS = [
  { servico_id: id(41), descricao: "Passeio de cão", preco_hora: 12, categoria_animal: "Cão" },
  { servico_id: id(42), descricao: "Visita a gato", preco_hora: 10, categoria_animal: "Gato" },
  { servico_id: id(43), descricao: "Pet sitting ao domicílio", preco_hora: 15, categoria_animal: "Geral" },
];
const FUNCIONARIOS = [
  { cod_func: id(51), nome: "Rita Sousa (teste)", especialidade: "Cães", contacto: "910000001" },
  { cod_func: id(52), nome: "Pedro Lima (teste)", especialidade: "Gatos", contacto: "910000002" },
];

async function criarDados() {
  await ok(db.from("Categoria").upsert(CATEGORIAS), "Categoria");
  await ok(db.from("Armazem").upsert(ARMAZEM), "Armazem");
  await ok(db.from("Fornecedor").upsert(FORNECEDOR), "Fornecedor");
  await ok(
    db.from("Produto").upsert(
      PRODUTOS.map(([n, nome, referencia, preco, stock_minimo, cat]) => ({
        id_produto: id(n), nome, referencia, preco, stock_minimo,
        categoria_id: id(cat), fornecedor_id: FORNECEDOR.fornecedor_id, ativo: true,
      }))
    ),
    "Produto"
  );
  await ok(
    db.from("Stock_Armazem").upsert(
      PRODUTOS.map(([n, , , , , , qtd]) => ({ stock_id: id(100 + n), id_produto: id(n), armazem_id: ARMAZEM.armazem_id, quantidade: qtd }))
    ),
    "Stock_Armazem"
  );
  await ok(db.from("Servico").upsert(SERVICOS.map((s) => ({ ...s, ativo: true }))), "Servico");
  await ok(db.from("Funcionario").upsert(FUNCIONARIOS.map((f) => ({ ...f, ativo: true }))), "Funcionario");
  console.log(`Dados de teste criados: ${PRODUTOS.length} produtos, ${SERVICOS.length} serviços, ${FUNCIONARIOS.length} funcionários.`);
}

const CONTAS = [
  { email: "admin@tuttipet.test", role: "admin" },
  { email: "gestor@tuttipet.test", role: "gestor" },
  { email: "funcionario@tuttipet.test", role: "funcionario", cod_func: id(51) },
  { email: "cliente@tuttipet.test", role: "cliente" },
];

async function criarContas() {
  const existentes = existsSync(FICHEIRO_CONTAS) ? JSON.parse(readFileSync(FICHEIRO_CONTAS, "utf8")) : {};
  for (const c of CONTAS) {
    if (existentes[c.email]) {
      console.log(`já existe: ${c.email}`);
      continue;
    }
    const password = randomBytes(9).toString("base64url");
    const { user } = await ok(db.auth.admin.createUser({ email: c.email, password, email_confirm: true }), `Auth ${c.email}`);
    if (c.role === "cliente") {
      // Criado diretamente (sem WF1), porque o Moloni está indisponível
      await ok(
        db.from("Cliente").insert({
          cliente_id: user.id, nome: "Cliente Teste", email: c.email, nif: "123456789",
          morada: "Rua de Teste 1, Braga", telemovel: "910000000",
        }),
        "Cliente"
      );
    }
    await ok(
      db.from("Perfil").insert({
        user_id: user.id, role: c.role,
        cliente_id: c.role === "cliente" ? user.id : null,
        cod_func: c.cod_func ?? null,
      }),
      "Perfil"
    );
    existentes[c.email] = { password, role: c.role, user_id: user.id };
    console.log(`criada: ${c.email} (${c.role})`);
  }
  writeFileSync(FICHEIRO_CONTAS, JSON.stringify(existentes, null, 2));
  console.log("Passwords guardadas em backend/.contas-teste.local.json (não vai para o git).");
}

async function apagarContas() {
  const { users } = await ok(db.auth.admin.listUsers({ perPage: 1000 }), "listUsers");
  const teste = users.filter((u) => u.email?.endsWith("@tuttipet.test"));
  for (const u of teste) {
    // O cliente de teste pode ter faturas (FK RESTRICT): apagar primeiro.
    const faturas = await ok(db.from("Fatura").select("fatura_id").eq("cliente_id", u.id), "Fatura");
    if (faturas.length) {
      const ids = faturas.map((f) => f.fatura_id);
      await ok(db.from("Item_Encomenda").delete().in("fatura_id", ids), "Item_Encomenda");
      await ok(db.from("Fatura").delete().in("fatura_id", ids), "Fatura");
    }
    await ok(db.from("Cliente").delete().eq("cliente_id", u.id), "Cliente"); // marcações vão em cascata
    await ok(db.auth.admin.deleteUser(u.id), `deleteUser ${u.email}`); // Perfil vai em cascata
    console.log(`apagada: ${u.email}`);
  }
  if (existsSync(FICHEIRO_CONTAS)) rmSync(FICHEIRO_CONTAS);
  console.log(`${teste.length} conta(s) de teste apagada(s).`);
}

async function apagarDados() {
  const ids = (ns) => ns.map(id);
  const produtos = ids(PRODUTOS.map((p) => p[0]));
  // Ordem inversa das FKs
  await ok(db.from("Compra_Fornecedor").delete().in("id_produto", produtos), "Compra_Fornecedor");
  await ok(db.from("Item_Encomenda").delete().in("id_produto", produtos), "Item_Encomenda");
  await ok(db.from("Stock_Armazem").delete().in("id_produto", produtos), "Stock_Armazem");
  await ok(db.from("Produto").delete().in("id_produto", produtos), "Produto");
  await ok(db.from("Marcacao").delete().in("servico_id", ids([41, 42, 43])), "Marcacao");
  await ok(db.from("Servico").delete().in("servico_id", ids([41, 42, 43])), "Servico");
  await ok(db.from("Funcionario").delete().in("cod_func", ids([51, 52])), "Funcionario");
  await ok(db.from("Fornecedor").delete().eq("fornecedor_id", FORNECEDOR.fornecedor_id), "Fornecedor");
  await ok(db.from("Armazem").delete().eq("armazem_id", ARMAZEM.armazem_id), "Armazem");
  await ok(db.from("Categoria").delete().in("categoria_id", ids([1, 2, 3])), "Categoria");
  console.log("Dados de teste apagados.");
}

const comandos = { dados: criarDados, contas: criarContas, "apagar-contas": apagarContas, "apagar-dados": apagarDados };
const cmd = process.argv[2];
if (!comandos[cmd]) {
  console.log(`Uso: node scripts/teste.mjs <${Object.keys(comandos).join("|")}>`);
  process.exit(1);
}
await comandos[cmd]();
