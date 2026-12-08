-- ==========================================================
-- Tutti Pet - Migração 003: Animais, Avaliações e estados dos Casos de Uso
-- Correr no SQL Editor do Supabase DEPOIS de schema.sql e 002_backend.sql.
-- É idempotente: pode ser corrida mais do que uma vez.
--
-- 1. Tabela "Animal"     (DER 4.2, UC2.5 Gerir Animais do Cliente)
-- 2. Tabela "Avaliacao"  (DER 4.2, UC2.6 Avaliar Serviço ou Produto)
-- 3. Campo animal_id na "Marcacao" (UC2.2 - a marcação é feita para um animal)
-- 4. Estados alinhados com os Casos de Uso:
--      Marcacao:          pendente_pagamento -> confirmado -> em_curso -> concluido | cancelado
--                         (deixa de existir "expirada": a reserva não paga passa a "cancelado")
--      Compra_Fornecedor: pendente -> entregue
-- ==========================================================

-- ----------------------------------------------------------
-- 1. Animal
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."Animal" (
    animal_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cliente_id UUID NOT NULL REFERENCES public."Cliente"(cliente_id) ON DELETE CASCADE,
    nome TEXT NOT NULL,
    especie VARCHAR(30) NOT NULL,          -- Cão, Gato, Ave, Roedor, ...
    raca TEXT,
    data_nascimento DATE,
    observacoes TEXT,                      -- alergias, medos, cuidados especiais
    criado_em TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT animal_data_nascimento_passada CHECK (data_nascimento IS NULL OR data_nascimento <= CURRENT_DATE)
);
CREATE INDEX IF NOT EXISTS idx_animal_cliente ON public."Animal"(cliente_id);

-- ----------------------------------------------------------
-- 2. Avaliacao (de um serviço concluído OU de um produto comprado)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."Avaliacao" (
    avaliacao_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cliente_id UUID NOT NULL REFERENCES public."Cliente"(cliente_id) ON DELETE CASCADE,
    marcacao_id UUID REFERENCES public."Marcacao"(marcacao_id) ON DELETE CASCADE,
    id_produto UUID REFERENCES public."Produto"(id_produto) ON DELETE CASCADE,
    nota INTEGER NOT NULL CHECK (nota BETWEEN 1 AND 5),
    comentario TEXT,
    data_avaliacao TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- avalia exatamente uma coisa: ou a marcação (serviço) ou o produto
    CONSTRAINT avaliacao_um_alvo CHECK ((marcacao_id IS NULL) <> (id_produto IS NULL))
);
-- UC2.6 FA02: uma avaliação por cliente para cada serviço/produto
CREATE UNIQUE INDEX IF NOT EXISTS uq_avaliacao_marcacao ON public."Avaliacao"(cliente_id, marcacao_id) WHERE marcacao_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_avaliacao_produto  ON public."Avaliacao"(cliente_id, id_produto)  WHERE id_produto  IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_avaliacao_produto ON public."Avaliacao"(id_produto);

-- ----------------------------------------------------------
-- 3. Marcacao.animal_id
-- ----------------------------------------------------------
ALTER TABLE public."Marcacao" ADD COLUMN IF NOT EXISTS animal_id UUID
    REFERENCES public."Animal"(animal_id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_marcacao_animal ON public."Marcacao"(animal_id, data_hora);

-- ----------------------------------------------------------
-- 4. Estados alinhados com os Casos de Uso
-- ----------------------------------------------------------
-- 4.1 Marcacao: converter dados antigos
UPDATE public."Marcacao" SET estado = CASE lower(estado)
        WHEN 'pendente'           THEN 'pendente_pagamento'
        WHEN 'confirmada'         THEN 'confirmado'
        WHEN 'concluida'          THEN 'concluido'
        WHEN 'cancelada'          THEN 'cancelado'
        WHEN 'expirada'           THEN 'cancelado'
        ELSE lower(estado) END
WHERE estado IS DISTINCT FROM CASE lower(estado)
        WHEN 'pendente'           THEN 'pendente_pagamento'
        WHEN 'confirmada'         THEN 'confirmado'
        WHEN 'concluida'          THEN 'concluido'
        WHEN 'cancelada'          THEN 'cancelado'
        WHEN 'expirada'           THEN 'cancelado'
        ELSE lower(estado) END;

ALTER TABLE public."Marcacao" ALTER COLUMN estado SET DEFAULT 'pendente_pagamento';
ALTER TABLE public."Marcacao" DROP CONSTRAINT IF EXISTS marcacao_estado_valido;
ALTER TABLE public."Marcacao" ADD CONSTRAINT marcacao_estado_valido
    CHECK (estado IN ('pendente_pagamento', 'confirmado', 'em_curso', 'concluido', 'cancelado'));

-- 4.2 Compra_Fornecedor: converter dados antigos
UPDATE public."Compra_Fornecedor" SET estado = 'entregue'
WHERE lower(estado) IN ('recebido', 'recebida', 'concluido', 'concluida', 'entregue') AND estado <> 'entregue';
UPDATE public."Compra_Fornecedor" SET estado = 'pendente'
WHERE lower(estado) NOT IN ('pendente', 'entregue');

ALTER TABLE public."Compra_Fornecedor" ALTER COLUMN estado SET DEFAULT 'pendente';
ALTER TABLE public."Compra_Fornecedor" DROP CONSTRAINT IF EXISTS compra_estado_valido;
ALTER TABLE public."Compra_Fornecedor" ADD CONSTRAINT compra_estado_valido
    CHECK (estado IN ('pendente', 'entregue'));

-- ----------------------------------------------------------
-- 5. Vista auxiliar: média das avaliações por produto (catálogo / chatbot)
-- ----------------------------------------------------------
CREATE OR REPLACE VIEW public.v_avaliacao_produto AS
SELECT id_produto, ROUND(AVG(nota)::numeric, 1) AS media, COUNT(*) AS total
FROM public."Avaliacao"
WHERE id_produto IS NOT NULL
GROUP BY id_produto;

-- Verificação rápida (deve devolver 0 linhas em ambas):
-- SELECT estado, count(*) FROM "Marcacao" WHERE estado NOT IN ('pendente_pagamento','confirmado','em_curso','concluido','cancelado') GROUP BY 1;
-- SELECT estado, count(*) FROM "Compra_Fornecedor" WHERE estado NOT IN ('pendente','entregue') GROUP BY 1;
