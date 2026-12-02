CREATE TABLE public."Cliente" (
    cliente_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), -- Pode ligar ao auth.users(id)
    nome TEXT NOT NULL,
    nif VARCHAR(9) UNIQUE,
    email TEXT UNIQUE NOT NULL,
    morada TEXT,
    telemovel VARCHAR(20),
    sap_bp_id VARCHAR(50),
    moloni_customer_id VARCHAR(50)
);

CREATE TABLE public."Funcionario" (
    cod_func UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    especialidade TEXT,
    contacto VARCHAR(50)
);

CREATE TABLE public."Fornecedor" (
    fornecedor_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    nif VARCHAR(9) UNIQUE,
    email TEXT,
    sap_supplier_id VARCHAR(50)
);

CREATE TABLE public."Categoria" (
    categoria_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome_categoria TEXT NOT NULL,
    tipo_categoria VARCHAR(50) -- Ex: Produto, Servico
);

CREATE TABLE public."Armazem" (
    armazem_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome_armazem TEXT NOT NULL,
    localizacao TEXT
);

-- ==========================================================
-- 2. PRODUTOS E SERVIÇOS
-- ==========================================================

CREATE TABLE public."Servico" (
    servico_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    descricao TEXT NOT NULL,
    preco_hora NUMERIC(10, 2) NOT NULL,
    categoria_animal VARCHAR(50)
);

CREATE TABLE public."Produto" (
    id_produto UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    referencia VARCHAR(100) UNIQUE,
    preco NUMERIC(10, 2) NOT NULL,
    stock_minimo INTEGER DEFAULT 0,
    categoria_id UUID REFERENCES public."Categoria"(categoria_id) ON DELETE SET NULL,
    fornecedor_id UUID REFERENCES public."Fornecedor"(fornecedor_id) ON DELETE SET NULL
);

-- ==========================================================
-- 3. TRANSAÇÕES, MARCAÇÕES, STOCK E FATURAÇÃO
-- ==========================================================

CREATE TABLE public."Marcacao" (
    marcacao_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cliente_id UUID NOT NULL REFERENCES public."Cliente"(cliente_id) ON DELETE CASCADE,
    cod_func UUID REFERENCES public."Funcionario"(cod_func) ON DELETE SET NULL,
    servico_id UUID NOT NULL REFERENCES public."Servico"(servico_id) ON DELETE RESTRICT,
    data_hora TIMESTAMPTZ NOT NULL,
    estado VARCHAR(30) DEFAULT 'pendente',
    morada_servico TEXT
);

CREATE TABLE public."Fatura" (
    fatura_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cliente_id UUID NOT NULL REFERENCES public."Cliente"(cliente_id) ON DELETE RESTRICT,
    numero_documento VARCHAR(100),
    valor_total NUMERIC(10, 2) NOT NULL,
    estado_pagamento VARCHAR(30) DEFAULT 'pendente',
    metodo_pagamento VARCHAR(50),
    data_emissao DATE DEFAULT CURRENT_DATE,
    moloni_invoice_id VARCHAR(50)
);

CREATE TABLE public."Item_Encomenda" (
    linha_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fatura_id UUID NOT NULL REFERENCES public."Fatura"(fatura_id) ON DELETE CASCADE,
    id_produto UUID REFERENCES public."Produto"(id_produto) ON DELETE RESTRICT,
    marcacao_id UUID REFERENCES public."Marcacao"(marcacao_id) ON DELETE RESTRICT,
    quantidade INTEGER NOT NULL DEFAULT 1,
    preco_unitario NUMERIC(10, 2) NOT NULL
);

CREATE TABLE public."Stock_Armazem" (
    stock_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_produto UUID NOT NULL REFERENCES public."Produto"(id_produto) ON DELETE CASCADE,
    armazem_id UUID NOT NULL REFERENCES public."Armazem"(armazem_id) ON DELETE CASCADE,
    quantidade INTEGER NOT NULL DEFAULT 0,
    UNIQUE(id_produto, armazem_id)
);

CREATE TABLE public."Compra_Fornecedor" (
    pedido_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_produto UUID NOT NULL REFERENCES public."Produto"(id_produto) ON DELETE RESTRICT,
    fornecedor_id UUID NOT NULL REFERENCES public."Fornecedor"(fornecedor_id) ON DELETE RESTRICT,
    quantidade_pedida INTEGER NOT NULL,
    data_pedido DATE DEFAULT CURRENT_DATE,
    estado VARCHAR(30) DEFAULT 'pendente'
);