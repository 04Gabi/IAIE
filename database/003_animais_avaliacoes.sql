-- ==========================================================
-- Tutti Pet - Migração 003: Animais e Avaliações (DER 4.2)
-- Correr no SQL Editor do Supabase DEPOIS de schema.sql e 002_backend.sql.
-- É idempotente: pode ser corrida mais do que uma vez.
--
-- Só ACRESCENTA estrutura; não altera os estados usados pelo backend e pelo frontend:
--   1. Tabela "Animal"     (UC2.5 Gerir Animais do Cliente; inativado em vez de apagado se tiver histórico)
--   2. Tabela "Avaliacao"  (UC2.6 Avaliar Serviço ou Produto)
--   3. Campo animal_id na "Marcacao" (UC2.2 - opcional, não afeta marcações antigas)
--   4. Repõe os estados antigos, caso a versão anterior deste ficheiro já tenha sido corrida
--   5. RLS ativo nas tabelas novas (só o backend, com a service_role, lhes acede)
--
-- Estados: o código usa pendente_pagamento / confirmada / em_curso / concluida /
-- cancelada / expirada (marcações) e pendente / recebido (compras). Nos Casos de Uso
-- e na interface mostram-se como Confirmado, Concluído, Cancelado e Entregue
-- ("expirada" = reserva não paga, apresentada como Cancelado).
-- ==========================================================
 
-- ----------------------------------------------------------
-- 1. Animal (campos do DER + os usados no formulário do frontend)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."Animal" (
    animal_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cliente_id UUID NOT NULL REFERENCES public."Cliente"(cliente_id) ON DELETE CASCADE,
    nome TEXT NOT NULL,
    especie VARCHAR(30) NOT NULL,          -- Cão, Gato, Ave, Roedor, ...
    raca TEXT,
    data_nascimento DATE,
    observacoes TEXT,                      -- DER: alergias, medos, cuidados especiais
    criado_em TIMESTAMPTZ DEFAULT now()
);
-- Campos extra do formulário "Os meus animais" (frontend). As "notas" do formulário
-- correspondem a observacoes do DER (não há coluna notas).
ALTER TABLE public."Animal" ADD COLUMN IF NOT EXISTS sexo VARCHAR(10);
ALTER TABLE public."Animal" ADD COLUMN IF NOT EXISTS peso_kg NUMERIC(5, 2);
ALTER TABLE public."Animal" ADD COLUMN IF NOT EXISTS vacinas TEXT;
ALTER TABLE public."Animal" ADD COLUMN IF NOT EXISTS foto_url TEXT;
-- UC2.5: um animal com histórico de marcações é inativado, não apagado
ALTER TABLE public."Animal" ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public."Animal" DROP COLUMN IF EXISTS notas;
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
-- 4. Se a versão anterior deste ficheiro já foi corrida: desfaz as restrições
--    de estado que obrigavam a nomes novos e repõe os nomes que o backend usa.
--    Quando não há nada a repor, estas instruções não fazem nada.
-- ----------------------------------------------------------
ALTER TABLE public."Marcacao" DROP CONSTRAINT IF EXISTS marcacao_estado_valido;
ALTER TABLE public."Compra_Fornecedor" DROP CONSTRAINT IF EXISTS compra_estado_valido;
UPDATE public."Marcacao" SET estado = CASE estado
        WHEN 'confirmado' THEN 'confirmada'
        WHEN 'concluido'  THEN 'concluida'
        WHEN 'cancelado'  THEN 'cancelada'
        ELSE estado END
WHERE estado IN ('confirmado', 'concluido', 'cancelado');
UPDATE public."Compra_Fornecedor" SET estado = 'recebido' WHERE estado = 'entregue';
-- (as reservas não pagas que a versão anterior passou de "expirada" a "cancelado"
--  ficam como "cancelada": o resultado para o cliente é o mesmo, o horário está livre)
DROP VIEW IF EXISTS public.v_avaliacao_produto;
 
-- ----------------------------------------------------------
-- 5. Média das avaliações por produto (catálogo / chatbot)
-- ----------------------------------------------------------
CREATE VIEW public.v_avaliacao_produto WITH (security_invoker = true) AS
SELECT id_produto, ROUND(AVG(nota)::numeric, 1) AS media, COUNT(*) AS total
FROM public."Avaliacao"
WHERE id_produto IS NOT NULL
GROUP BY id_produto;
 
-- ----------------------------------------------------------
-- 6. Segurança: RLS ativo e sem policies -> a chave pública (anon/authenticated)
--    não lê nem altera animais e avaliações. O backend usa a service_role,
--    que ignora o RLS, por isso não é afetado.
-- ----------------------------------------------------------
ALTER TABLE public."Animal"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Avaliacao" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.v_avaliacao_produto FROM anon, authenticated;
 