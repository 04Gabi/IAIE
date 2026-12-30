# Workflows n8n da Tutti Pet

Exportados do n8n local e versionados aqui. As credenciais (Supabase, SAP) **não** vão no ficheiro:
cada workflow só guarda a referência; no n8n de quem importa é preciso escolher a credencial em cada nó.

| Ficheiro | Webhook | O que faz | Alterações face ao original |
|---|---|---|---|
| WF0 - Gestao Assincrona Tokens Moloni | `renovar-moloni` + a cada 45 min | renova `access_token` Moloni | `client_id`/`client_secret` passam a ser lidos de `config_tokens` (deixaram de estar escritos no URL) |
| WF1 - Registo e Sincronizacao Cliente | `POST registar-cliente` | NIF → Moloni → SAP BP → `Cliente` | nenhuma |
| WF2 - Sincronizacao Catalogo Produtos | `GET sincronizar-catalogo` + a cada 30 min | SAP → Moloni → `Produto` | grava `moloni_product_id` no Supabase (necessário para faturar); ver "Pendentes" |
| WF3 - Emitir Fatura-Recibo Moloni (API) | `POST emitir-fatura` | Fatura-Recibo no Moloni para uma `Fatura` já paga | **novo**; substitui o antigo "WF3 - Orquestracao Checkout e Faturacao" |
| WF4 - Encomenda a Fornecedor | `POST encomendar-fornecedor` | cria o fornecedor (se faltar) e a nota de encomenda no Moloni, em rascunho | **novo**; ver "WF4" |

### WF4 - Encomenda a Fornecedor

O gestor cria a compra no painel (`POST /api/manager/purchases`) e a API envia-a ao WF4, se
`N8N_COMPRAS_ATIVAS=true` no `.env` do backend. Ligar só depois de o WF4 estar publicado.

- O fornecedor é procurado no Moloni pelo NIF e só é criado se não existir.
- O `pedido_id` vai em `your_reference`: repetir o pedido devolve a mesma encomenda.
- A encomenda não mexe no stock. Na receção, a API dá entrada no Supabase e o WF2 acerta o Moloni.
- O preço de compra é fictício: metade do preço de venda sem IVA.
- **Falta a parte do SAP** (ordem de compra e entrada de mercadoria): entra depois de "Moloni aceitou?",
  antes de "Preparar Resposta".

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
