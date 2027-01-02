# IAIE
Projeto do IAIE para TuttiPet

## Arrancar em localhost com Docker

O `docker-compose.yml` arranca o site, a API e o n8n. A base de dados continua no Supabase (cloud).

| O quê | Endereço |
|---|---|
| Site (React) | http://localhost:5173 |
| API (Express) | http://localhost:4000/api/health |
| n8n | http://localhost:5678 |

### Primeira vez

1. Instalar e abrir o [Docker Desktop](https://www.docker.com/products/docker-desktop/).
2. Criar os dois ficheiros com as chaves. Nunca vão para o Git.
   - `backend/.env`, a partir de `backend/.env.example`
   - `tuttipet-frontend/.env`, a partir de `tuttipet-frontend/.env.example`
3. Fechar o site, a API e o n8n que estejam a correr fora do Docker, porque usam os mesmos endereços.
4. Na pasta do projeto:

   ```
   docker compose up --build
   ```

5. Abrir http://localhost:5173. Para parar, `Ctrl+C` no terminal.

Nas vezes seguintes basta o passo 4. O `--build` é preciso sempre que o código ou o `tuttipet-frontend/.env` mudam.

### n8n

Na primeira vez, o Docker importa os workflows da pasta `n8n` e cria as credenciais. Falta fazer à mão:

1. Abrir http://localhost:5678 e criar a conta. É local, só existe neste computador.
2. Em **Credentials**, abrir **SAP S/4HANA** e preencher o utilizador e a password. A do Supabase já vem preenchida.
3. Publicar só os workflows que forem precisos.

**Os workflows vêm desativados de propósito**, porque trabalham no SAP e no Moloni reais:

- **WF0** renova o token do Moloni. Deve estar ativo num só computador de cada vez, senão um pode invalidar o token do outro.
- **WF1** cria clientes no Moloni e no SAP. Sem ele, o registo de clientes novos no site não funciona.
- **WF2** altera artigos e stock no Moloni a cada 30 minutos.
- **WF3** emite os documentos no Moloni depois do pagamento e dá saída de stock.
- **WF4** cria encomendas a fornecedores. Precisa também de `N8N_COMPRAS_ATIVAS=true` em `backend/.env`.
- - **WF5** regista no SAP a receção das encomendas ("Marcar entregue"). Tem de ser publicado no n8n, tal como o WF4, e só recebe encomendas que tenham ordem de compra criada pelo WF4.

Um workflow publicado continua ativo da próxima vez que o Docker arrancar.

### Se algo falhar

| Mensagem | O que fazer |
|---|---|
| `env file ... not found` | Falta criar `backend/.env`. |
| `Falta preencher em tuttipet-frontend/.env` | Preencher as variáveis indicadas. |
| `port is already allocated` ou `address already in use` | Fechar o que está a correr fora do Docker nesse endereço. |
| `Variável de ambiente em falta` | Preencher essa variável em `backend/.env`. |

Para voltar a importar os workflows do zero: `docker compose down -v`. Isto apaga a conta, as credenciais e as
alterações feitas **no n8n do Docker**; não mexe no Supabase, no SAP nem no Moloni.
