-- ==========================================================
-- Tutti Pet - Migração 002: suporte ao backend (API Express + n8n)
-- Correr no SQL Editor do Supabase DEPOIS de schema.sql.
-- É idempotente: pode ser corrida mais do que uma vez.
-- ==========================================================

-- ----------------------------------------------------------
-- 1. Tokens das integrações (já usada pelos workflows n8n)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.config_tokens (
    servico TEXT PRIMARY KEY,            -- 'moloni'
    access_token TEXT,
    refresh_token TEXT,
    atualizado_em TIMESTAMPTZ DEFAULT now()
);
-- Credenciais da app Moloni passam a viver aqui (e não escritas no WF0)
ALTER TABLE public.config_tokens ADD COLUMN IF NOT EXISTS client_id TEXT;
ALTER TABLE public.config_tokens ADD COLUMN IF NOT EXISTS client_secret TEXT;

-- ----------------------------------------------------------
-- 2. Perfis de utilizador (liga Supabase Auth -> papel na app)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."Perfil" (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'cliente'
        CHECK (role IN ('cliente', 'funcionario', 'gestor', 'admin')),
    cliente_id UUID REFERENCES public."Cliente"(cliente_id) ON DELETE CASCADE,
    cod_func UUID REFERENCES public."Funcionario"(cod_func) ON DELETE SET NULL,
    criado_em TIMESTAMPTZ DEFAULT now()
);

-- ----------------------------------------------------------
-- 3. Colunas novas nas tabelas existentes
-- ----------------------------------------------------------
ALTER TABLE public."Cliente"  ADD COLUMN IF NOT EXISTS codigo_postal VARCHAR(10);
ALTER TABLE public."Cliente"  ADD COLUMN IF NOT EXISTS cidade TEXT;

ALTER TABLE public."Funcionario" ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public."Produto" ADD COLUMN IF NOT EXISTS moloni_product_id VARCHAR(50);
ALTER TABLE public."Produto" ADD COLUMN IF NOT EXISTS descricao TEXT;
ALTER TABLE public."Produto" ADD COLUMN IF NOT EXISTS imagem_url TEXT;
ALTER TABLE public."Produto" ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public."Servico" ADD COLUMN IF NOT EXISTS moloni_product_id VARCHAR(50);
ALTER TABLE public."Servico" ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT true;

-- Estados usados pela API: pendente_pagamento, confirmada, em_curso,
-- concluida, cancelada, expirada
ALTER TABLE public."Marcacao" ADD COLUMN IF NOT EXISTS duracao_horas NUMERIC(4, 1) NOT NULL DEFAULT 1;
ALTER TABLE public."Marcacao" ADD COLUMN IF NOT EXISTS criado_em TIMESTAMPTZ DEFAULT now();
ALTER TABLE public."Marcacao" ADD COLUMN IF NOT EXISTS expira_em TIMESTAMPTZ;
ALTER TABLE public."Marcacao" ALTER COLUMN estado SET DEFAULT 'pendente_pagamento';

-- estado_pagamento: pendente, pago, falhado
-- estado_faturacao: pendente, em_emissao, emitida, erro (Moloni)
ALTER TABLE public."Fatura" ADD COLUMN IF NOT EXISTS stripe_payment_id VARCHAR(100) UNIQUE;
ALTER TABLE public."Fatura" ADD COLUMN IF NOT EXISTS estado_faturacao VARCHAR(20) NOT NULL DEFAULT 'pendente';
ALTER TABLE public."Fatura" ADD COLUMN IF NOT EXISTS criado_em TIMESTAMPTZ DEFAULT now();

ALTER TABLE public."Compra_Fornecedor" ADD COLUMN IF NOT EXISTS data_rececao DATE;
ALTER TABLE public."Compra_Fornecedor" ADD COLUMN IF NOT EXISTS armazem_id UUID
    REFERENCES public."Armazem"(armazem_id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_marcacao_func_data ON public."Marcacao"(cod_func, data_hora);
CREATE INDEX IF NOT EXISTS idx_marcacao_cliente   ON public."Marcacao"(cliente_id);
CREATE INDEX IF NOT EXISTS idx_fatura_cliente     ON public."Fatura"(cliente_id);

-- ----------------------------------------------------------
-- 4. Logs das integrações (UC5.3 - monitorização e reprocessamento)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."Log_Integracao" (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    operacao VARCHAR(60) NOT NULL,      -- ex: registar-cliente, emitir-fatura
    sistema VARCHAR(20) NOT NULL,       -- n8n, moloni, sap, stripe
    estado VARCHAR(20) NOT NULL,        -- sucesso, erro, reprocessado
    payload JSONB,
    resposta JSONB,
    mensagem_erro TEXT,
    tentativas INTEGER NOT NULL DEFAULT 1,
    criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_log_estado ON public."Log_Integracao"(estado, criado_em DESC);

-- ----------------------------------------------------------
-- 5. Baixa de stock atómica (usada no checkout)
--    Retira primeiro do armazém com mais stock; falha se não houver.
-- ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.baixar_stock(p_produto UUID, p_quantidade INTEGER)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_total INTEGER;
    v_falta INTEGER := p_quantidade;
    v_linha RECORD;
    v_tirar INTEGER;
BEGIN
    SELECT COALESCE(SUM(quantidade), 0) INTO v_total
    FROM public."Stock_Armazem"
    WHERE id_produto = p_produto;

    IF v_total < p_quantidade THEN
        RAISE EXCEPTION 'Stock insuficiente para o produto % (disponível %, pedido %)',
            p_produto, v_total, p_quantidade;
    END IF;

    FOR v_linha IN
        SELECT stock_id, quantidade FROM public."Stock_Armazem"
        WHERE id_produto = p_produto AND quantidade > 0
        ORDER BY quantidade DESC
        FOR UPDATE
    LOOP
        EXIT WHEN v_falta = 0;
        v_tirar := LEAST(v_linha.quantidade, v_falta);
        UPDATE public."Stock_Armazem" SET quantidade = quantidade - v_tirar
        WHERE stock_id = v_linha.stock_id;
        v_falta := v_falta - v_tirar;
    END LOOP;
END;
$$;

-- Entrada de stock (receção de compra a fornecedor)
CREATE OR REPLACE FUNCTION public.entrar_stock(p_produto UUID, p_armazem UUID, p_quantidade INTEGER)
RETURNS VOID
LANGUAGE sql
AS $$
    INSERT INTO public."Stock_Armazem"(id_produto, armazem_id, quantidade)
    VALUES (p_produto, p_armazem, p_quantidade)
    ON CONFLICT (id_produto, armazem_id)
    DO UPDATE SET quantidade = public."Stock_Armazem".quantidade + EXCLUDED.quantidade;
$$;

-- Só o backend (service_role) pode chamar estas funções
REVOKE EXECUTE ON FUNCTION public.baixar_stock(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.entrar_stock(UUID, UUID, INTEGER) FROM PUBLIC, anon, authenticated;
