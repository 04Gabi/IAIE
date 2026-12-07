# Tutti Pet - Backend (API Express)

API REST que serve o frontend React. É a **única** peça com a chave secreta do Supabase.
As integrações com **SAP S/4HANA** e **Moloni** são orquestradas no **n8n** (pasta `/n8n`);
a API chama os webhooks do n8n e regista cada chamada em `Log_Integracao`.

```
React (Vite :5173) ──HTTP──▶ API Express (:4000) ──▶ Supabase (Postgres + Auth)
                                   │
                                   ├──webhooks──▶ n8n (:5678) ──▶ SAP (Business Partners, Produtos)
                                   │                          └──▶ Moloni (Clientes, Artigos, Faturas-Recibo)
                                   └──▶ Stripe (pagamentos, modo teste) / Moloni (PDF, serviços)
```

## Arranque

1. **Base de dados**: no SQL Editor do Supabase correr `database/schema.sql` (se ainda não) e depois `database/002_backend.sql`.
   Na linha `config_tokens` do Moloni preencher `client_id` e `client_secret` (usados pelo WF0).
2. **n8n**: importar os workflows de `/n8n` (ver secção n8n) e ativá-los. Correr `n8n` no terminal.
3. **API**:
   ```powershell
   cd backend
   copy .env.example .env   # preencher chaves
   npm install
   npm run dev              # http://localhost:4000/api/health
   npm test                 # testes das regras (NIF, agenda)
   ```
4. **Primeiro admin**: criar um utilizador em Supabase → Authentication e inserir
   `insert into "Perfil"(user_id, role) values ('<uuid do utilizador>', 'admin');`.
   A partir daí, o admin cria funcionários/gestores com `POST /api/admin/users`.

## Dados e contas de teste

```powershell
cd backend
node scripts/teste.mjs dados          # categorias, produtos, stock, serviços, funcionários
node scripts/teste.mjs contas         # admin/gestor/funcionário/cliente @tuttipet.test
node scripts/teste.mjs apagar-contas  # apaga as contas e o que o cliente de teste criou
node scripts/teste.mjs apagar-dados   # apaga os dados de teste
```

As passwords ficam em `backend/.contas-teste.local.json` (ignorado pelo git).
Os registos de teste têm IDs começados por `7e570000`, por isso podem ser apagados sem tocar em dados reais.

## Autenticação

Supabase Auth. O login devolve `access_token`; o frontend envia-o em todos os pedidos:
`Authorization: Bearer <access_token>`. O papel (`cliente`, `funcionario`, `gestor`, `admin`) está na tabela `Perfil`.
Hierarquia: admin ⊃ gestor ⊃ funcionário. Clientes só veem os seus dados.

## Endpoints

| Método | Rota | Quem | Caso de uso |
|---|---|---|---|
| POST | `/api/auth/signup` | público | UC1.1 registo: valida NIF → Auth → **WF1** (Moloni + SAP + `Cliente`) → `Perfil` |
| POST | `/api/auth/signin` · `/refresh` | público | UC1.2 login / renovar sessão |
| GET | `/api/auth/me` | autenticado | perfil atual |
| GET | `/api/catalog?tipo=&categoria=&q=&ordem=preco_asc` | público | UC2.1 catálogo (produtos + serviços, `esgotado`, preço com IVA) |
| GET | `/api/catalog/categorias` · `/produtos/:id` · `/servicos/:id` | público | detalhes |
| GET | `/api/bookings/availability?data_hora=&duracao_horas=` | autenticado | UC2.2 vagas + alternativas |
| POST | `/api/bookings` | cliente | UC2.2 reserva com funcionário alocado (expira em 15 min se não for paga) |
| GET | `/api/bookings/:id` | dono/func./gestor | detalhe |
| PATCH | `/api/bookings/:id/cancel` | cliente | UC2.4 cancelar (até 24h antes) |
| PATCH | `/api/bookings/:id/status` | funcionário | UC3.2 `confirmada → em_curso → concluida` |
| POST | `/api/checkout/quote` | cliente | resumo do carrinho com IVA |
| POST | `/api/checkout` | cliente | UC2.3 cria pagamento (Stripe ou simulado) + `Fatura` pendente |
| POST | `/api/checkout/confirm` | cliente | verifica pagamento → baixa stock → confirma marcações → **WF3** Fatura-Recibo |
| GET | `/api/client/history` | cliente | UC2.4 marcações + faturas |
| PATCH | `/api/client/profile` | cliente | morada / telemóvel |
| GET | `/api/invoices/:id/pdf` | dono/gestor | link do PDF no Moloni |
| GET | `/api/staff/schedule?de=&ate=` | funcionário | UC3.1 agenda |
| GET | `/api/manager/bookings` · `/funcionarios` | gestor | quadro de alocação |
| PATCH | `/api/manager/bookings/:id/reassign` | gestor | UC4.1 reatribuir (valida conflitos) |
| GET | `/api/manager/stock?alertas=true` | gestor | UC4.2 alertas de stock mínimo |
| GET/POST | `/api/manager/purchases` | gestor | UC4.2 compras a fornecedor |
| PATCH | `/api/manager/purchases/:id/receive` | gestor | UC4.2 receção → entrada de stock |
| GET | `/api/manager/dashboard?de=&ate=` | gestor | UC4.3 métricas |
| POST | `/api/admin/sync-catalog` | admin | UC5.1 dispara **WF2** (SAP → Moloni → Supabase) |
| GET/POST/PUT/DELETE | `/api/admin/services` | admin | UC5.2 serviços (sincroniza artigo no Moloni) |
| POST | `/api/admin/users` | admin | criar contas da equipa |
| GET | `/api/admin/logs?estado=erro` | admin | UC5.3 logs de integração |
| POST | `/api/admin/retry/:log_id` | admin | UC5.3 reprocessar falha |
| GET | `/api/admin/faturas-pendentes` · POST `/faturas/:id/emitir` | admin | faturas pagas sem documento Moloni |

Erros vêm sempre como `{ "erro": "mensagem", "detalhes": {...} }` com o código HTTP adequado
(400 validação, 401 sessão, 403 permissões, 404, 409 conflito de agenda/stock, 402 pagamento, 502 SAP/Moloni/n8n).

### Fluxo de checkout (para o frontend)

1. `POST /api/bookings` para cada serviço (fica `pendente_pagamento`).
2. `POST /api/checkout` com `{ produtos: [{id_produto, quantidade}], marcacoes: [marcacao_id] }`.
3. Se `pagamento.modo === "stripe"`: confirmar com Stripe Elements usando `pagamento.client_secret`.
   Em modo `simulado` saltar este passo.
4. `POST /api/checkout/confirm` com `{ fatura_id }` → devolve a fatura (com `numero_documento` do Moloni).
5. `GET /api/invoices/:fatura_id/pdf` para o link de download.

Preços na BD e no Moloni são **sem IVA**; a API calcula o IVA (23%) por linha.

## Contrato com o n8n

| Webhook | Workflow | Pedido da API | Resposta esperada |
|---|---|---|---|
| `POST /webhook/registar-cliente` | WF1 | `{cliente_id, nome, email, nif, morada, telemovel, codigo_postal, cidade}` | `{status, moloni_customer_id, sap_bp_id}` (e o WF1 grava `Cliente`) |
| `GET /webhook/sincronizar-catalogo` | WF2 | - | (corre em segundo plano) |
| `POST /webhook/emitir-fatura` | WF3 (API) | `{fatura_id, moloni_customer_id, document_set_id, payment_method_id, valor_total, observacoes, tax_id, tax_value, itens:[{moloni_product_id, nome, quantidade, preco_unitario}]}` | `{status:"sucesso", document_id, numero_documento}` |
| `POST /webhook/renovar-moloni` | WF0 | - | renova tokens em `config_tokens` |
