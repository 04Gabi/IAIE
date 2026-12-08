-- ==========================================================
-- Tutti Pet - 005: DADOS DE TESTE completos para a defesa (ação 8 da Ata n.º 5)
-- Correr no SQL Editor do Supabase DEPOIS de 003_animais_avaliacoes.sql.
-- Idempotente (ON CONFLICT DO NOTHING). Todos os IDs começam por 7e570000,
-- tal como em backend/scripts/teste.mjs, por isso apagam-se sem tocar em dados reais
-- (ver bloco "LIMPEZA" no fim do ficheiro).
--
-- Conteúdo: 7 categorias, 2 armazéns, 4 fornecedores, 18 produtos (vários abaixo do
-- stock mínimo / em rutura), 5 serviços, 4 funcionários, 6 clientes, 10 animais,
-- 9 marcações (concluídas, confirmadas e 1 cancelada), 9 faturas pagas, 9 avaliações e
-- 6 compras a fornecedor (3 pendentes e 3 entregues).
-- Se a conta cliente@tuttipet.test já existir (node scripts/teste.mjs contas), recebe
-- também 2 animais (Bolinhas e Mia) para a demonstração da marcação.
-- ==========================================================
BEGIN;

-- Categorias
INSERT INTO public."Categoria"(categoria_id, nome_categoria, tipo_categoria) VALUES
  ('7e570000-0000-4000-8000-000000000001', 'Alimentação', 'Produto'),
  ('7e570000-0000-4000-8000-000000000002', 'Brinquedos', 'Produto'),
  ('7e570000-0000-4000-8000-000000000003', 'Higiene', 'Produto'),
  ('7e570000-0000-4000-8000-000000000004', 'Snacks', 'Produto'),
  ('7e570000-0000-4000-8000-000000000005', 'Passeio', 'Produto'),
  ('7e570000-0000-4000-8000-000000000006', 'Camas e conforto', 'Produto'),
  ('7e570000-0000-4000-8000-000000000007', 'Areias e WC', 'Produto')
ON CONFLICT DO NOTHING;

-- Armazéns
INSERT INTO public."Armazem"(armazem_id, nome_armazem, localizacao) VALUES
  ('7e570000-0000-4000-8000-000000000010', 'Armazém Braga (teste)', 'Braga'),
  ('7e570000-0000-4000-8000-000000000011', 'Armazém Porto (teste)', 'Porto')
ON CONFLICT DO NOTHING;

-- Fornecedores (sap_supplier_id = Business Partner fornecedor no SAP)
INSERT INTO public."Fornecedor"(fornecedor_id, nome, nif, email, sap_supplier_id) VALUES
  ('7e570000-0000-4000-8000-000000000020', 'PetFood Distribuição (teste)', '999999990', 'fornecedor@tuttipet.test', '17300020'),
  ('7e570000-0000-4000-8000-000000000021', 'NutriPet Lda', '509100210', 'encomendas@nutripet.tuttipet.test', '17300021'),
  ('7e570000-0000-4000-8000-000000000022', 'Distribuidora Animal', '509100228', 'compras@distanimal.tuttipet.test', '17300022'),
  ('7e570000-0000-4000-8000-000000000023', 'Pescot Portugal', '509100236', 'b2b@pescot.tuttipet.test', '17300023')
ON CONFLICT DO NOTHING;

-- Produtos (preço SEM IVA, como no Moloni)
INSERT INTO public."Produto"(id_produto, nome, referencia, preco, stock_minimo, categoria_id, fornecedor_id, descricao, ativo) VALUES
  ('7e570000-0000-4000-8000-000000000031', 'Ração Cão Adulto 3kg', 'TESTE-001', 18.5, 5, '7e570000-0000-4000-8000-000000000001', '7e570000-0000-4000-8000-000000000020', NULL, true),
  ('7e570000-0000-4000-8000-000000000032', 'Ração Gato Esterilizado 2kg', 'TESTE-002', 15.9, 5, '7e570000-0000-4000-8000-000000000001', '7e570000-0000-4000-8000-000000000020', NULL, true),
  ('7e570000-0000-4000-8000-000000000033', 'Biscoitos Dentários', 'TESTE-003', 5.2, 10, '7e570000-0000-4000-8000-000000000001', '7e570000-0000-4000-8000-000000000020', NULL, true),
  ('7e570000-0000-4000-8000-000000000034', 'Bola Mordedora', 'TESTE-004', 6.5, 3, '7e570000-0000-4000-8000-000000000002', '7e570000-0000-4000-8000-000000000020', NULL, true),
  ('7e570000-0000-4000-8000-000000000035', 'Arranhador para Gato', 'TESTE-005', 24.9, 2, '7e570000-0000-4000-8000-000000000002', '7e570000-0000-4000-8000-000000000020', NULL, true),
  ('7e570000-0000-4000-8000-000000000036', 'Champô Pelo Sensível', 'TESTE-006', 8.75, 4, '7e570000-0000-4000-8000-000000000003', '7e570000-0000-4000-8000-000000000020', NULL, true),
  ('7e570000-0000-4000-8000-000000000201', 'Comida Húmida Gato Frango e Salmão 100 g', 'PN-CH100', 1.21, 12, '7e570000-0000-4000-8000-000000000001', '7e570000-0000-4000-8000-000000000021', 'Purenatural · comida húmida para gato adulto, frango e salmão.', true),
  ('7e570000-0000-4000-8000-000000000202', 'Ração Gato Esterilizado Regular 37 400 g', 'RC-GE37', 5.04, 5, '7e570000-0000-4000-8000-000000000001', '7e570000-0000-4000-8000-000000000021', 'Royal Canin · ração seca para gato adulto esterilizado.', true),
  ('7e570000-0000-4000-8000-000000000203', 'Ração Cão Adulto Raças Médias 3 kg', 'PE-CA3', 20.24, 5, '7e570000-0000-4000-8000-000000000001', '7e570000-0000-4000-8000-000000000023', 'Pescot · ração completa para cão adulto de raça média.', true),
  ('7e570000-0000-4000-8000-000000000204', 'Brinquedo Classic para Roer', 'KG-CL1', 10.56, 5, '7e570000-0000-4000-8000-000000000002', '7e570000-0000-4000-8000-000000000023', 'Kong · brinquedo resistente em borracha natural.', true),
  ('7e570000-0000-4000-8000-000000000205', 'Areia Aglomerante Tofu Natural 12 l', 'CF-AT12', 12.19, 5, '7e570000-0000-4000-8000-000000000007', '7e570000-0000-4000-8000-000000000022', 'Catfield · areia vegetal aglomerante e biodegradável.', true),
  ('7e570000-0000-4000-8000-000000000206', 'Champô Hipoalergénico 250 ml', 'DX-CH250', 7.3, 8, '7e570000-0000-4000-8000-000000000003', '7e570000-0000-4000-8000-000000000022', 'Champô suave para peles sensíveis.', true),
  ('7e570000-0000-4000-8000-000000000207', 'Coleira Ajustável M', 'BZ-CM', 8.1, 10, '7e570000-0000-4000-8000-000000000005', '7e570000-0000-4000-8000-000000000023', 'Coleira em nylon com fecho de segurança.', true),
  ('7e570000-0000-4000-8000-000000000208', 'Peitoral Ajustável para Cão M', 'FD-PAM', 12.11, 4, '7e570000-0000-4000-8000-000000000005', '7e570000-0000-4000-8000-000000000023', 'Freedog · peitoral acolchoado e refletor.', true),
  ('7e570000-0000-4000-8000-000000000209', 'Cama Igloo para Gato', 'TX-IGL', 22.76, 3, '7e570000-0000-4000-8000-000000000006', '7e570000-0000-4000-8000-000000000022', 'Trixie · cama fechada em pelúcia.', true),
  ('7e570000-0000-4000-8000-000000000210', 'Snack Dental para Cão (7 un.)', 'PN-SD7', 3.24, 10, '7e570000-0000-4000-8000-000000000004', '7e570000-0000-4000-8000-000000000021', 'Snacks dentais para a higiene oral diária.', true),
  ('7e570000-0000-4000-8000-000000000211', 'Brinquedo Stick com Penas e Bola', 'LB-STK', 2.92, 4, '7e570000-0000-4000-8000-000000000002', '7e570000-0000-4000-8000-000000000022', 'Little & Bigger · cana interativa para gato.', true),
  ('7e570000-0000-4000-8000-000000000212', 'Arranhador para Gato Batres Bege', 'TX-ARB', 16.64, 2, '7e570000-0000-4000-8000-000000000006', '7e570000-0000-4000-8000-000000000022', 'Trixie · arranhador com plataforma.', true)
ON CONFLICT DO NOTHING;

-- Stock por armazém
INSERT INTO public."Stock_Armazem"(stock_id, id_produto, armazem_id, quantidade) VALUES
  ('7e570000-0000-4000-8000-000000000131', '7e570000-0000-4000-8000-000000000031', '7e570000-0000-4000-8000-000000000010', 25),
  ('7e570000-0000-4000-8000-000000000132', '7e570000-0000-4000-8000-000000000032', '7e570000-0000-4000-8000-000000000010', 3),
  ('7e570000-0000-4000-8000-000000000133', '7e570000-0000-4000-8000-000000000033', '7e570000-0000-4000-8000-000000000010', 40),
  ('7e570000-0000-4000-8000-000000000134', '7e570000-0000-4000-8000-000000000034', '7e570000-0000-4000-8000-000000000010', 12),
  ('7e570000-0000-4000-8000-000000000135', '7e570000-0000-4000-8000-000000000035', '7e570000-0000-4000-8000-000000000010', 0),
  ('7e570000-0000-4000-8000-000000000136', '7e570000-0000-4000-8000-000000000036', '7e570000-0000-4000-8000-000000000010', 8),
  ('7e570000-0000-4000-8000-000000001201', '7e570000-0000-4000-8000-000000000201', '7e570000-0000-4000-8000-000000000010', 0),
  ('7e570000-0000-4000-8000-000000002201', '7e570000-0000-4000-8000-000000000201', '7e570000-0000-4000-8000-000000000011', 0),
  ('7e570000-0000-4000-8000-000000001202', '7e570000-0000-4000-8000-000000000202', '7e570000-0000-4000-8000-000000000010', 3),
  ('7e570000-0000-4000-8000-000000002202', '7e570000-0000-4000-8000-000000000202', '7e570000-0000-4000-8000-000000000011', 0),
  ('7e570000-0000-4000-8000-000000001203', '7e570000-0000-4000-8000-000000000203', '7e570000-0000-4000-8000-000000000010', 2),
  ('7e570000-0000-4000-8000-000000002203', '7e570000-0000-4000-8000-000000000203', '7e570000-0000-4000-8000-000000000011', 2),
  ('7e570000-0000-4000-8000-000000001204', '7e570000-0000-4000-8000-000000000204', '7e570000-0000-4000-8000-000000000010', 10),
  ('7e570000-0000-4000-8000-000000002204', '7e570000-0000-4000-8000-000000000204', '7e570000-0000-4000-8000-000000000011', 8),
  ('7e570000-0000-4000-8000-000000001205', '7e570000-0000-4000-8000-000000000205', '7e570000-0000-4000-8000-000000000010', 5),
  ('7e570000-0000-4000-8000-000000002205', '7e570000-0000-4000-8000-000000000205', '7e570000-0000-4000-8000-000000000011', 0),
  ('7e570000-0000-4000-8000-000000001206', '7e570000-0000-4000-8000-000000000206', '7e570000-0000-4000-8000-000000000010', 14),
  ('7e570000-0000-4000-8000-000000002206', '7e570000-0000-4000-8000-000000000206', '7e570000-0000-4000-8000-000000000011', 12),
  ('7e570000-0000-4000-8000-000000001207', '7e570000-0000-4000-8000-000000000207', '7e570000-0000-4000-8000-000000000010', 25),
  ('7e570000-0000-4000-8000-000000002207', '7e570000-0000-4000-8000-000000000207', '7e570000-0000-4000-8000-000000000011', 16),
  ('7e570000-0000-4000-8000-000000001208', '7e570000-0000-4000-8000-000000000208', '7e570000-0000-4000-8000-000000000010', 6),
  ('7e570000-0000-4000-8000-000000002208', '7e570000-0000-4000-8000-000000000208', '7e570000-0000-4000-8000-000000000011', 3),
  ('7e570000-0000-4000-8000-000000001209', '7e570000-0000-4000-8000-000000000209', '7e570000-0000-4000-8000-000000000010', 4),
  ('7e570000-0000-4000-8000-000000002209', '7e570000-0000-4000-8000-000000000209', '7e570000-0000-4000-8000-000000000011', 2),
  ('7e570000-0000-4000-8000-000000001210', '7e570000-0000-4000-8000-000000000210', '7e570000-0000-4000-8000-000000000010', 30),
  ('7e570000-0000-4000-8000-000000002210', '7e570000-0000-4000-8000-000000000210', '7e570000-0000-4000-8000-000000000011', 20),
  ('7e570000-0000-4000-8000-000000001211', '7e570000-0000-4000-8000-000000000211', '7e570000-0000-4000-8000-000000000010', 12),
  ('7e570000-0000-4000-8000-000000002211', '7e570000-0000-4000-8000-000000000211', '7e570000-0000-4000-8000-000000000011', 6),
  ('7e570000-0000-4000-8000-000000001212', '7e570000-0000-4000-8000-000000000212', '7e570000-0000-4000-8000-000000000010', 1),
  ('7e570000-0000-4000-8000-000000002212', '7e570000-0000-4000-8000-000000000212', '7e570000-0000-4000-8000-000000000011', 1)
ON CONFLICT DO NOTHING;

-- Serviços PetCare (preço por hora SEM IVA)
INSERT INTO public."Servico"(servico_id, descricao, preco_hora, categoria_animal, ativo) VALUES
  ('7e570000-0000-4000-8000-000000000041', 'Passeio de cão', 12, 'Cão', true),
  ('7e570000-0000-4000-8000-000000000042', 'Visita a gato', 10, 'Gato', true),
  ('7e570000-0000-4000-8000-000000000043', 'Pet sitting ao domicílio', 15, 'Geral', true),
  ('7e570000-0000-4000-8000-000000000044', 'Banho e tosquia', 20, 'Cão', true),
  ('7e570000-0000-4000-8000-000000000045', 'Banho e secagem', 18, 'Geral', true)
ON CONFLICT DO NOTHING;

-- Funcionários (pet sitters)
INSERT INTO public."Funcionario"(cod_func, nome, especialidade, contacto, ativo) VALUES
  ('7e570000-0000-4000-8000-000000000051', 'Rita Sousa (teste)', 'Cães', '910000001', true),
  ('7e570000-0000-4000-8000-000000000052', 'Pedro Lima (teste)', 'Gatos', '910000002', true),
  ('7e570000-0000-4000-8000-000000000053', 'Ana Martins', 'Grooming', '910000003', true),
  ('7e570000-0000-4000-8000-000000000054', 'Rui Pereira', 'Cães e passeios', '910000004', true)
ON CONFLICT DO NOTHING;

-- Clientes (sem conta de login: servem para o dashboard e para o agente de gestão)
INSERT INTO public."Cliente"(cliente_id, nome, nif, email, morada, codigo_postal, cidade, telemovel) VALUES
  ('7e570000-0000-4000-8000-000000000601', 'Ana Ferreira', '234567813', 'ana.ferreira@exemplo.tuttipet.test', 'Rua das Flores 12, 2.º Esq.', '4700-000', 'Braga', '912345601'),
  ('7e570000-0000-4000-8000-000000000602', 'João Costa', '234567821', 'joao.costa@exemplo.tuttipet.test', 'Avenida da Boavista 1500', '4100-114', 'Porto', '912345602'),
  ('7e570000-0000-4000-8000-000000000603', 'Beatriz Almeida', '234567830', 'beatriz.almeida@exemplo.tuttipet.test', 'Largo do Toural 8', '4810-427', 'Guimarães', '912345603'),
  ('7e570000-0000-4000-8000-000000000604', 'Miguel Rodrigues', '234567848', 'miguel.rodrigues@exemplo.tuttipet.test', 'Rua do Souto 45', '4700-329', 'Braga', '912345604'),
  ('7e570000-0000-4000-8000-000000000605', 'Sofia Martins', '234567856', 'sofia.martins@exemplo.tuttipet.test', 'Rua de Santa Catarina 210', '4000-447', 'Porto', '912345605'),
  ('7e570000-0000-4000-8000-000000000606', 'Rui Oliveira', '234567864', 'rui.oliveira@exemplo.tuttipet.test', 'Praça D. Maria II 3', '4760-111', 'Vila Nova de Famalicão', '912345606')
ON CONFLICT DO NOTHING;

-- Animais (UC2.5)
INSERT INTO public."Animal"(animal_id, cliente_id, nome, especie, raca, data_nascimento, observacoes) VALUES
  ('7e570000-0000-4000-8000-000000000701', '7e570000-0000-4000-8000-000000000601', 'Balu', 'Cão', 'Rafeiro', '2020-03-10', 'Sem alergias. Adora bolas.'),
  ('7e570000-0000-4000-8000-000000000702', '7e570000-0000-4000-8000-000000000601', 'Floco', 'Gato', 'Europeu comum', '2020-06-01', 'Tem medo do secador.'),
  ('7e570000-0000-4000-8000-000000000703', '7e570000-0000-4000-8000-000000000602', 'Bolt', 'Cão', 'Labrador Retriever', '2021-09-15', 'Muito energético; puxa a trela.'),
  ('7e570000-0000-4000-8000-000000000704', '7e570000-0000-4000-8000-000000000603', 'Mia', 'Gato', 'Siamês', '2019-11-20', 'Medicação para a tiroide às 9h.'),
  ('7e570000-0000-4000-8000-000000000705', '7e570000-0000-4000-8000-000000000603', 'Nina', 'Roedor', 'Coelho anão', '2023-02-14', 'Só come feno e legumes frescos.'),
  ('7e570000-0000-4000-8000-000000000706', '7e570000-0000-4000-8000-000000000604', 'Thor', 'Cão', 'Pastor Alemão', '2018-05-05', 'Reativo a outros cães machos.'),
  ('7e570000-0000-4000-8000-000000000707', '7e570000-0000-4000-8000-000000000605', 'Luna', 'Gato', 'Persa', '2022-01-30', 'Pelo longo: escovar todos os dias.'),
  ('7e570000-0000-4000-8000-000000000708', '7e570000-0000-4000-8000-000000000606', 'Kiko', 'Ave', 'Caturra', '2021-07-07', 'Não abrir a gaiola perto de janelas.')
ON CONFLICT DO NOTHING;

-- Animais do cliente de teste com login (só se a conta já existir)
INSERT INTO public."Animal"(animal_id, cliente_id, nome, especie, raca, data_nascimento, observacoes)
SELECT v.animal_id::uuid, c.cliente_id, v.nome, v.especie, v.raca, v.nasc::date, v.obs
FROM public."Cliente" c
CROSS JOIN (VALUES
  ('7e570000-0000-4000-8000-000000000781', 'Bolinhas', 'Cão', 'Caniche', '2021-04-02', 'Gosta de passeios curtos.'),
  ('7e570000-0000-4000-8000-000000000782', 'Mia', 'Gato', 'Europeu comum', '2022-08-19', 'Assusta-se com barulhos.')
) AS v(animal_id, nome, especie, raca, nasc, obs)
WHERE c.email = 'cliente@tuttipet.test'
ON CONFLICT DO NOTHING;

-- Marcações (estados com os nomes usados pelo backend; datas relativas ao dia em que o script é corrido)
INSERT INTO public."Marcacao"(marcacao_id, cliente_id, animal_id, servico_id, cod_func, data_hora, duracao_horas, estado, morada_servico) VALUES
  ('7e570000-0000-4000-8000-000000000801', '7e570000-0000-4000-8000-000000000601', '7e570000-0000-4000-8000-000000000701', '7e570000-0000-4000-8000-000000000041', '7e570000-0000-4000-8000-000000000051', date_trunc('day', now()) + interval '-12 days 10 hours', 1, 'concluida', 'Rua das Flores 12, 2.º Esq., Braga'),
  ('7e570000-0000-4000-8000-000000000802', '7e570000-0000-4000-8000-000000000601', '7e570000-0000-4000-8000-000000000702', '7e570000-0000-4000-8000-000000000042', '7e570000-0000-4000-8000-000000000052', date_trunc('day', now()) + interval '-8 days 15 hours', 1, 'concluida', 'Rua das Flores 12, 2.º Esq., Braga'),
  ('7e570000-0000-4000-8000-000000000803', '7e570000-0000-4000-8000-000000000602', '7e570000-0000-4000-8000-000000000703', '7e570000-0000-4000-8000-000000000044', '7e570000-0000-4000-8000-000000000053', date_trunc('day', now()) + interval '-5 days 11 hours', 1.5, 'concluida', 'Avenida da Boavista 1500, Porto'),
  ('7e570000-0000-4000-8000-000000000804', '7e570000-0000-4000-8000-000000000603', '7e570000-0000-4000-8000-000000000704', '7e570000-0000-4000-8000-000000000043', '7e570000-0000-4000-8000-000000000052', date_trunc('day', now()) + interval '-3 days 9 hours', 3, 'concluida', 'Largo do Toural 8, Guimarães'),
  ('7e570000-0000-4000-8000-000000000805', '7e570000-0000-4000-8000-000000000604', '7e570000-0000-4000-8000-000000000706', '7e570000-0000-4000-8000-000000000041', '7e570000-0000-4000-8000-000000000051', date_trunc('day', now()) + interval '-2 days 17 hours', 1, 'cancelada', 'Rua do Souto 45, Braga'),
  ('7e570000-0000-4000-8000-000000000806', '7e570000-0000-4000-8000-000000000605', '7e570000-0000-4000-8000-000000000707', '7e570000-0000-4000-8000-000000000045', '7e570000-0000-4000-8000-000000000053', date_trunc('day', now()) + interval '2 days 10 hours', 1, 'confirmada', 'Rua de Santa Catarina 210, Porto'),
  ('7e570000-0000-4000-8000-000000000807', '7e570000-0000-4000-8000-000000000601', '7e570000-0000-4000-8000-000000000701', '7e570000-0000-4000-8000-000000000044', '7e570000-0000-4000-8000-000000000054', date_trunc('day', now()) + interval '3 days 14 hours', 1.5, 'confirmada', 'Rua das Flores 12, 2.º Esq., Braga'),
  ('7e570000-0000-4000-8000-000000000808', '7e570000-0000-4000-8000-000000000606', '7e570000-0000-4000-8000-000000000708', '7e570000-0000-4000-8000-000000000043', '7e570000-0000-4000-8000-000000000052', date_trunc('day', now()) + interval '4 days 9 hours', 2, 'confirmada', 'Praça D. Maria II 3, Vila Nova de Famalicão'),
  ('7e570000-0000-4000-8000-000000000809', '7e570000-0000-4000-8000-000000000604', '7e570000-0000-4000-8000-000000000706', '7e570000-0000-4000-8000-000000000041', '7e570000-0000-4000-8000-000000000054', date_trunc('day', now()) + interval '6 days 18 hours', 1, 'confirmada', 'Rua do Souto 45, Braga')
ON CONFLICT DO NOTHING;

-- Faturas pagas (a 909 ficou com erro de emissão no Moloni, para a demo do UC5.3)
INSERT INTO public."Fatura"(fatura_id, cliente_id, numero_documento, valor_total, estado_pagamento, metodo_pagamento, data_emissao, stripe_payment_id, estado_faturacao) VALUES
  ('7e570000-0000-4000-8000-000000000901', '7e570000-0000-4000-8000-000000000601', 'FR TP2026/101', 39.66, 'pago', 'Simulado', CURRENT_DATE + -12, 'sim_teste_901', 'emitida'),
  ('7e570000-0000-4000-8000-000000000902', '7e570000-0000-4000-8000-000000000601', 'FR TP2026/102', 12.3, 'pago', 'Simulado', CURRENT_DATE + -8, 'sim_teste_902', 'emitida'),
  ('7e570000-0000-4000-8000-000000000903', '7e570000-0000-4000-8000-000000000602', 'FR TP2026/103', 45.88, 'pago', 'Simulado', CURRENT_DATE + -5, 'sim_teste_903', 'emitida'),
  ('7e570000-0000-4000-8000-000000000904', '7e570000-0000-4000-8000-000000000603', 'FR TP2026/104', 67.75, 'pago', 'Simulado', CURRENT_DATE + -4, 'sim_teste_904', 'emitida'),
  ('7e570000-0000-4000-8000-000000000905', '7e570000-0000-4000-8000-000000000604', 'FR TP2026/105', 22.95, 'pago', 'Simulado', CURRENT_DATE + -10, 'sim_teste_905', 'emitida'),
  ('7e570000-0000-4000-8000-000000000906', '7e570000-0000-4000-8000-000000000605', 'FR TP2026/106', 31.07, 'pago', 'Simulado', CURRENT_DATE + -1, 'sim_teste_906', 'emitida'),
  ('7e570000-0000-4000-8000-000000000907', '7e570000-0000-4000-8000-000000000601', 'FR TP2026/107', 36.9, 'pago', 'Simulado', CURRENT_DATE + -1, 'sim_teste_907', 'emitida'),
  ('7e570000-0000-4000-8000-000000000908', '7e570000-0000-4000-8000-000000000606', 'FR TP2026/108', 40.49, 'pago', 'Simulado', CURRENT_DATE + -1, 'sim_teste_908', 'emitida'),
  ('7e570000-0000-4000-8000-000000000909', '7e570000-0000-4000-8000-000000000604', NULL, 22.73, 'pago', 'Simulado', CURRENT_DATE + 0, 'sim_teste_909', 'erro')
ON CONFLICT DO NOTHING;

INSERT INTO public."Item_Encomenda"(linha_id, fatura_id, id_produto, marcacao_id, quantidade, preco_unitario) VALUES
  ('7e570000-0000-4000-8000-000000001001', '7e570000-0000-4000-8000-000000000901', NULL, '7e570000-0000-4000-8000-000000000801', 1, 12.0),
  ('7e570000-0000-4000-8000-000000001002', '7e570000-0000-4000-8000-000000000901', '7e570000-0000-4000-8000-000000000203', NULL, 1, 20.24),
  ('7e570000-0000-4000-8000-000000001003', '7e570000-0000-4000-8000-000000000902', NULL, '7e570000-0000-4000-8000-000000000802', 1, 10.0),
  ('7e570000-0000-4000-8000-000000001004', '7e570000-0000-4000-8000-000000000903', NULL, '7e570000-0000-4000-8000-000000000803', 1, 30.0),
  ('7e570000-0000-4000-8000-000000001005', '7e570000-0000-4000-8000-000000000903', '7e570000-0000-4000-8000-000000000206', NULL, 1, 7.3),
  ('7e570000-0000-4000-8000-000000001006', '7e570000-0000-4000-8000-000000000904', NULL, '7e570000-0000-4000-8000-000000000804', 1, 45.0),
  ('7e570000-0000-4000-8000-000000001007', '7e570000-0000-4000-8000-000000000904', '7e570000-0000-4000-8000-000000000202', NULL, 2, 5.04),
  ('7e570000-0000-4000-8000-000000001008', '7e570000-0000-4000-8000-000000000905', '7e570000-0000-4000-8000-000000000204', NULL, 1, 10.56),
  ('7e570000-0000-4000-8000-000000001009', '7e570000-0000-4000-8000-000000000905', '7e570000-0000-4000-8000-000000000207', NULL, 1, 8.1),
  ('7e570000-0000-4000-8000-000000001010', '7e570000-0000-4000-8000-000000000906', NULL, '7e570000-0000-4000-8000-000000000806', 1, 18.0),
  ('7e570000-0000-4000-8000-000000001011', '7e570000-0000-4000-8000-000000000906', '7e570000-0000-4000-8000-000000000201', NULL, 6, 1.21),
  ('7e570000-0000-4000-8000-000000001012', '7e570000-0000-4000-8000-000000000907', NULL, '7e570000-0000-4000-8000-000000000807', 1, 30.0),
  ('7e570000-0000-4000-8000-000000001013', '7e570000-0000-4000-8000-000000000908', NULL, '7e570000-0000-4000-8000-000000000808', 1, 30.0),
  ('7e570000-0000-4000-8000-000000001014', '7e570000-0000-4000-8000-000000000908', '7e570000-0000-4000-8000-000000000211', NULL, 1, 2.92),
  ('7e570000-0000-4000-8000-000000001015', '7e570000-0000-4000-8000-000000000909', NULL, '7e570000-0000-4000-8000-000000000809', 1, 12.0),
  ('7e570000-0000-4000-8000-000000001016', '7e570000-0000-4000-8000-000000000909', '7e570000-0000-4000-8000-000000000210', NULL, 2, 3.24)
ON CONFLICT DO NOTHING;

-- Avaliações (UC2.6): de serviços concluídos e de produtos comprados
INSERT INTO public."Avaliacao"(avaliacao_id, cliente_id, marcacao_id, id_produto, nota, comentario, data_avaliacao) VALUES
  ('7e570000-0000-4000-8000-000000001101', '7e570000-0000-4000-8000-000000000601', '7e570000-0000-4000-8000-000000000801', NULL, 5, 'A Rita foi impecável com o Balu. Voltou cansado e feliz!', now() + interval '-11 days'),
  ('7e570000-0000-4000-8000-000000001102', '7e570000-0000-4000-8000-000000000601', '7e570000-0000-4000-8000-000000000802', NULL, 4, 'O Floco estava tranquilo quando cheguei. Recomendo.', now() + interval '-7 days'),
  ('7e570000-0000-4000-8000-000000001103', '7e570000-0000-4000-8000-000000000602', '7e570000-0000-4000-8000-000000000803', NULL, 5, 'O Bolt ficou lindo e cheiroso.', now() + interval '-4 days'),
  ('7e570000-0000-4000-8000-000000001104', '7e570000-0000-4000-8000-000000000603', '7e570000-0000-4000-8000-000000000804', NULL, 4, 'Muito cuidadosa com a medicação da Mia.', now() + interval '-2 days'),
  ('7e570000-0000-4000-8000-000000001105', '7e570000-0000-4000-8000-000000000601', NULL, '7e570000-0000-4000-8000-000000000203', 5, 'O Balu adora esta ração.', now() + interval '-9 days'),
  ('7e570000-0000-4000-8000-000000001106', '7e570000-0000-4000-8000-000000000602', NULL, '7e570000-0000-4000-8000-000000000206', 4, 'Bom para pele sensível, cheiro suave.', now() + interval '-3 days'),
  ('7e570000-0000-4000-8000-000000001107', '7e570000-0000-4000-8000-000000000603', NULL, '7e570000-0000-4000-8000-000000000202', 3, 'A Mia não gostou muito do sabor.', now() + interval '-2 days'),
  ('7e570000-0000-4000-8000-000000001108', '7e570000-0000-4000-8000-000000000604', NULL, '7e570000-0000-4000-8000-000000000204', 5, 'Indestrutível, mesmo para o Thor!', now() + interval '-6 days'),
  ('7e570000-0000-4000-8000-000000001109', '7e570000-0000-4000-8000-000000000604', NULL, '7e570000-0000-4000-8000-000000000207', 4, 'Boa qualidade, mas o tamanho M é justo.', now() + interval '-6 days')
ON CONFLICT DO NOTHING;

-- Compras a fornecedor (UC4.2): pendentes e entregues (no backend, entregue = 'recebido')
INSERT INTO public."Compra_Fornecedor"(pedido_id, id_produto, fornecedor_id, quantidade_pedida, data_pedido, estado, data_rececao, armazem_id) VALUES
  ('7e570000-0000-4000-8000-000000001201', '7e570000-0000-4000-8000-000000000201', '7e570000-0000-4000-8000-000000000021', 40, CURRENT_DATE + -1, 'pendente', NULL, NULL),
  ('7e570000-0000-4000-8000-000000001202', '7e570000-0000-4000-8000-000000000202', '7e570000-0000-4000-8000-000000000021', 20, CURRENT_DATE + -1, 'pendente', NULL, NULL),
  ('7e570000-0000-4000-8000-000000001203', '7e570000-0000-4000-8000-000000000032', '7e570000-0000-4000-8000-000000000020', 15, CURRENT_DATE + -2, 'pendente', NULL, NULL),
  ('7e570000-0000-4000-8000-000000001204', '7e570000-0000-4000-8000-000000000203', '7e570000-0000-4000-8000-000000000023', 15, CURRENT_DATE + -9, 'recebido', CURRENT_DATE + -6, '7e570000-0000-4000-8000-000000000010'),
  ('7e570000-0000-4000-8000-000000001205', '7e570000-0000-4000-8000-000000000204', '7e570000-0000-4000-8000-000000000023', 10, CURRENT_DATE + -20, 'recebido', CURRENT_DATE + -16, '7e570000-0000-4000-8000-000000000011'),
  ('7e570000-0000-4000-8000-000000001206', '7e570000-0000-4000-8000-000000000206', '7e570000-0000-4000-8000-000000000022', 12, CURRENT_DATE + -14, 'recebido', CURRENT_DATE + -11, '7e570000-0000-4000-8000-000000000010')
ON CONFLICT DO NOTHING;

COMMIT;

-- Resumo para confirmar que correu bem
SELECT 'clientes' AS tabela, count(*) FROM public."Cliente" WHERE cliente_id::text LIKE '7e570000%'
UNION ALL SELECT 'animais', count(*) FROM public."Animal" WHERE animal_id::text LIKE '7e570000%'
UNION ALL SELECT 'produtos', count(*) FROM public."Produto" WHERE id_produto::text LIKE '7e570000%'
UNION ALL SELECT 'marcacoes', count(*) FROM public."Marcacao" WHERE marcacao_id::text LIKE '7e570000%'
UNION ALL SELECT 'faturas', count(*) FROM public."Fatura" WHERE fatura_id::text LIKE '7e570000%'
UNION ALL SELECT 'avaliacoes', count(*) FROM public."Avaliacao" WHERE avaliacao_id::text LIKE '7e570000%'
UNION ALL SELECT 'compras pendentes', count(*) FROM public."Compra_Fornecedor" WHERE pedido_id::text LIKE '7e570000%' AND estado = 'pendente'
UNION ALL SELECT 'compras entregues', count(*) FROM public."Compra_Fornecedor" WHERE pedido_id::text LIKE '7e570000%' AND estado = 'recebido';

-- ==========================================================
-- LIMPEZA (só se for preciso recomeçar): descomentar e correr.
-- ==========================================================
-- BEGIN;
-- DELETE FROM public."Avaliacao"         WHERE avaliacao_id::text LIKE '7e570000%';
-- DELETE FROM public."Item_Encomenda"    WHERE linha_id::text     LIKE '7e570000%';
-- DELETE FROM public."Fatura"            WHERE fatura_id::text    LIKE '7e570000%';
-- DELETE FROM public."Compra_Fornecedor" WHERE pedido_id::text    LIKE '7e570000%';
-- DELETE FROM public."Marcacao"          WHERE marcacao_id::text  LIKE '7e570000%';
-- DELETE FROM public."Animal"            WHERE animal_id::text    LIKE '7e570000%';
-- DELETE FROM public."Cliente"           WHERE cliente_id::text   LIKE '7e570000%';
-- DELETE FROM public."Stock_Armazem"     WHERE stock_id::text     LIKE '7e570000%';
-- DELETE FROM public."Produto"           WHERE id_produto::text   LIKE '7e570000%';
-- DELETE FROM public."Servico"           WHERE servico_id::text   LIKE '7e570000%';
-- DELETE FROM public."Funcionario"       WHERE cod_func::text     LIKE '7e570000%';
-- DELETE FROM public."Fornecedor"        WHERE fornecedor_id::text LIKE '7e570000%';
-- DELETE FROM public."Armazem"           WHERE armazem_id::text   LIKE '7e570000%';
-- DELETE FROM public."Categoria"         WHERE categoria_id::text LIKE '7e570000%';
-- COMMIT;
-- (as contas @tuttipet.test apagam-se com: node scripts/teste.mjs apagar-contas)
