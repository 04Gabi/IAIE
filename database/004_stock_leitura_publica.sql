-- 004 - Leitura pública do stock
-- O chatbot Tutti lê o catálogo no browser com a chave publishable (role anon).
-- Com RLS ativo e sem policy de SELECT, Stock_Armazem devolvia 0 linhas e
-- todos os produtos apareciam como "Esgotado".
-- Só permite LER; escritas continuam reservadas ao backend (service_role).

DROP POLICY IF EXISTS "stock leitura publica" ON public."Stock_Armazem";

CREATE POLICY "stock leitura publica" ON public."Stock_Armazem"
    FOR SELECT
    TO anon, authenticated
    USING (true);
