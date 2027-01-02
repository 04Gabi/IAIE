# Workflows n8n da Tutti Pet

Exportados do n8n local e versionados aqui. As credenciais (Supabase, SAP) **não** vão no ficheiro:
cada workflow só guarda a referência; no n8n de quem importa é preciso escolher a credencial em cada nó.

| Ficheiro | Webhook | O que faz | Alterações face ao original |
|---|---|---|---|
| WF0 - Gestao Assincrona Tokens Moloni | `renovar-moloni` + a cada 45 min | renova `access_token` Moloni | `client_id`/`client_secret` passam a ser lidos de `config_tokens` (deixaram de estar escritos no URL) |
| WF1 - Registo e Sincronizacao Cliente | `POST registar-cliente` | NIF → Moloni → SAP BP → `Cliente` | nenhuma |
| WF2 - Sincronizacao Catalogo Produtos | `GET sincronizar-catalogo` + a cada 30 min | SAP → Moloni → `Produto` | grava `moloni_product_id` no Supabase (necessário para faturar); ver "Pendentes" |
| WF3 - Emitir Fatura-Recibo Moloni (API) | `POST emitir-fatura` | Fatura-Recibo no Moloni para uma `Fatura` já paga | **novo**; substitui o antigo "WF3 - Orquestracao Checkout e Faturacao" |
| WF4 - Encomenda a Fornecedor | `POST encomendar-fornecedor` | cria o fornecedor (se faltar) e a nota de encomenda no Moloni, em rascunho, e a ordem de compra no SAP | **novo**; ver "WF4" |
| WF5 - Rececao de Encomenda | `POST receber-encomenda` | regista no SAP a entrada da mercadoria de uma ordem do WF4 | **novo**; ver "WF5" |

### WF4 - Encomenda a Fornecedor

O gestor cria a compra no painel (`POST /api/manager/purchases`) e a API envia-a ao WF4, se
`N8N_COMPRAS_ATIVAS=true` no `.env` do backend. Ligar só depois de o WF4 estar publicado.

- O fornecedor é procurado no Moloni pelo NIF e só é criado se não existir.
- O `pedido_id` vai em `your_reference`: repetir o pedido devolve a mesma encomenda.
- A encomenda não mexe no stock. Na receção, a API dá entrada no Supabase e o WF2 acerta o Moloni.
- O preço de compra é fictício: metade do preço de venda sem IVA.
- No SAP, cria um rascunho da ordem de compra, valida-o e só depois o ativa. Se algo falhar antes disso,
  apaga o rascunho e a API regista o erro, que se pode reprocessar no painel de administração.
- Os últimos 12 caracteres do `pedido_id` vão em `CorrespncExternalReference`: repetir o pedido encontra a mesma ordem.
- A ordem não leva categoria de imputação. Com `K` (centro de custo), a mercadoria ia para consumo e não para o stock.
- O fornecedor tem de ter `sap_supplier_id` no Supabase. Cada pedido leva um só artigo.

### WF5 - Rececao de Encomenda

O gestor carrega em "Marcar entregue" (`PATCH /api/manager/purchases/:id/receive`). Com `N8N_COMPRAS_ATIVAS=true`,
a API chama o WF5 e **só dá entrada no Supabase depois de o SAP confirmar**; a seguir pede ao WF2 que acerte o Moloni.

- A ordem é encontrada pela referência gravada pelo WF4. Uma encomenda sem ordem no SAP não pode ser recebida.
- Regista o movimento 101 para o depósito `TG00`, com a quantidade toda. Não há receções parciais.
- Se a ordem já tiver sido recebida, devolve o documento existente: repetir é seguro.
- Recusa ordens com categoria de imputação (`K`), porque a mercadoria não entraria em stock.
- O SAP só aceita a data de hoje se o período desse mês estiver aberto.

Porque um WF3 novo: no antigo (1) o nó do Moloni só enviava o **primeiro** campo do formulário
(`Object.keys(...)[0]`), (2) o pagamento ia sem IVA, (3) três nós Supabase não tinham credencial e
(4) a gravação de `Fatura`/`Item_Encomenda` passou para a API, que já as cria no checkout.
O antigo pode ficar desativado no n8n.

## Importar

Com o n8n parado:

```powershell
n8n import:workflow --input="n8n\WF3 - Emitir Fatura-Recibo Moloni (API).json"
```

Depois, no editor: abrir o workflow, confirmar a credencial "Supabase account" no nó "Obter Token Moloni" e **ativar**.
Para o WF0 corrigido, importar por cima do existente (mesmo id) e preencher `client_id`/`client_secret` na tabela `config_tokens`.

## Pendentes

- **WF2**: o nó "SAP - Listar Produtos" consulta o `CATALOGSERVICE` (lista de serviços OData), não os produtos.
  O nó seguinte espera `d.results[].Product` + `to_Description`, ou seja, algo como
  `/sap/opu/odata/sap/API_PRODUCT_SRV/A_Product?$expand=to_Description&$format=json&$top=50` - falta confirmar no Postman se o serviço está ativo no sistema S20.
- **WF1**: não verifica se o NIF já existe no SAP/Moloni (a API só verifica no Supabase).
