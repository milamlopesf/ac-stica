-- ============================================================================
-- Painel Acústica — retrato completo do banco de dados (Supabase)
-- ============================================================================
--
-- Este arquivo documenta TUDO que existe hoje no projeto Supabase
-- "acustica-dashboard": tabelas, políticas de RLS e buckets de Storage.
--
-- Ele existe para o caso de perdermos o histórico da conversa com o Claude —
-- com este arquivo + o código do repositório, dá para reconstruir o banco do
-- zero em um projeto Supabase novo, do jeitinho que está hoje em produção.
--
-- NÃO é para rodar contra o banco atual (que já tem tudo isso criado).
-- Serve como documentação / plano de reconstrução caso seja necessário.
--
-- Padrão de permissões (RLS) usado em todas as tabelas do app:
--   - leitura (select): pública, qualquer pessoa
--   - inserir/atualizar/apagar: só quem tem profiles.role = 'editor'
-- ============================================================================


-- ============================================================================
-- 1. TABELAS PRINCIPAIS (schema original do app)
-- ============================================================================

create table projetos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  etapa text not null check (etapa in ('DNN','EP','AP','EX','OBRA','GARANTIA')),
  status text not null check (status in ('A Fazer','Em Andamento','Aguardando Terceiros','Concluído','Atrasado')),
  entrega date,
  solicitado_em date,
  diretor text,
  gerente text,
  projetista text,
  projeto_vinculado_id uuid references projetos(id) on delete set null
    constraint projetos_vinculado_nao_self check (projeto_vinculado_id is distinct from id),
  logo_cliente_storage text,
  created_at timestamptz default now()
);

create index idx_projetos_vinculado on projetos(projeto_vinculado_id);

-- Também usada como "Ações combinadas" (aba Ações do projeto): mesma
-- tabela, campo responsavel é o nome livre de quem ficou responsável
-- pela ação (não precisa ser diretor/gerente/projetista do projeto).
create table atividades (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade,
  texto text not null,
  status text not null default 'pendente' check (status in ('pendente','andamento','concluido')),
  prioridade text default 'Média' check (prioridade in ('Baixa','Média','Alta','Urgente')),
  data_vencimento date,
  progresso int default 0 check (progresso between 0 and 100),
  etapa text,
  diretor text,
  gerente text,
  projetista text,
  responsavel text,
  created_at timestamptz default now()
);

-- Avaliação da entrega do projetista externo (aba "Avaliação do Projetista"):
-- só aparece quando projetos.projetista não é 'Interno'.
create table avaliacoes_projetista (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  projetista text not null,
  nota text not null check (nota in ('Ótimo','Bom','Regular','Ruim')),
  diagnostico text,
  created_at timestamptz default now()
);

create index idx_avaliacoes_projeto on avaliacoes_projetista(projeto_id);

create table notas (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade,
  texto text not null,
  created_at timestamptz default now()
);

create table reunioes (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade,
  titulo text not null,
  data date not null,
  participantes text,
  conteudo text,
  created_at timestamptz default now()
);

create table anexos (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade,
  nome_arquivo text not null,
  caminho_storage text not null,
  tamanho_bytes int,
  created_at timestamptz default now()
);

-- Histórico de mudanças de etapa e status (aba "Histórico" do projeto).
-- Preenchida automaticamente pelo gatilho on_projeto_mudou (seção 7) — não é
-- inserida diretamente pelo app.
create table projeto_historico (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade,
  campo text not null check (campo in ('etapa', 'status')),
  valor_anterior text,
  valor_novo text not null,
  created_at timestamptz default now()
);

-- Cronograma de etapas por projeto (aba "Cronograma" / Gantt). Cada linha é
-- uma etapa (EP1, EP2, AP, EX) de uma fase do projeto, com data inicial,
-- data final e se já foi concluída (data_conclusao é preenchida
-- automaticamente quando marcada concluída, editável depois pra corrigir).
create table cronograma_etapas (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  fase text not null default 'Única',
  etapa text not null,
  ordem int not null default 0,
  data_inicio date,
  data_fim date,
  concluido boolean not null default false,
  data_conclusao date,
  responsavel text,
  created_at timestamptz default now()
);

create index idx_cronograma_projeto on cronograma_etapas(projeto_id);

-- Reunião Consultores: atas e listas de tarefas da reunião semanal com a
-- diretoria, independente de projeto.
create table reunioes_consultores (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  titulo text not null,
  participantes text,
  pauta text,
  created_at timestamptz default now()
);

create table reunioes_consultores_tarefas (
  id uuid primary key default gen_random_uuid(),
  reuniao_id uuid not null references reunioes_consultores(id) on delete cascade,
  texto text not null,
  responsavel text,
  concluido boolean not null default false,
  concluido_em date,
  ordem int not null default 0,
  created_at timestamptz default now()
);

create index idx_reunioes_consultores_tarefas_reuniao on reunioes_consultores_tarefas(reuniao_id);

-- Cadastro de equipe: foto de cada diretor/gerente, casada pelo nome com os
-- campos livres projetos.diretor / projetos.gerente (mostrada no card e na
-- lista de projetos, no painel de detalhe e no relatório em PDF).
create table pessoas_equipe (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  foto_storage text,
  created_at timestamptz default now()
);

-- Controle de pedidos de reembolso de viagem a obra (aba "Reembolsos").
-- "data" é o mês/dia de referência da viagem (usado pro resumo mensal);
-- data_recebimento só é preenchida quando o status vira "recebido". "valor"
-- é calculado automaticamente como a soma dos 3 comprovantes.
create table reembolsos_obra (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade not null,
  valor_ida numeric(12, 2) not null default 0 check (valor_ida >= 0),
  valor_volta numeric(12, 2) not null default 0 check (valor_volta >= 0),
  valor_casa numeric(12, 2) not null default 0 check (valor_casa >= 0),
  valor numeric(12, 2) generated always as (valor_ida + valor_volta + valor_casa) stored,
  data date not null default current_date,
  status text not null default 'pendente' check (status in ('pendente', 'lancado', 'recebido')),
  data_previsao_pagamento date,
  data_recebimento date,
  comprovante_ida_storage text,
  comprovante_volta_storage text,
  comprovante_casa_storage text,
  created_at timestamptz default now()
);

-- Rascunho em andamento da ferramenta "Vistoria Acústica (WhatsApp)" (aba
-- Planilhas de Cálculo): salvo automaticamente enquanto o usuário revisa as
-- ocorrências, pra não perder o trabalho se fechar a tela ou precisar
-- ajustar algo depois. Um rascunho por projeto; "fotos" guarda cada foto
-- como data URL (base64) direto no jsonb, sem precisar de bucket.
create table vistoria_rascunhos (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade not null unique,
  data text,
  itens jsonb not null default '[]'::jsonb,
  fotos jsonb not null default '{}'::jsonb,
  plantas jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- Cadastro de fornecedores digitados na Vistoria Acústica (WhatsApp): cada
-- nome novo digitado no campo "fornecedor" de uma ocorrência fica salvo
-- aqui, virando sugestão pras próximas vistorias.
create table vistoria_fornecedores (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  created_at timestamptz default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'viewer' check (role in ('viewer','editor'))
);


-- ============================================================================
-- 2. BIBLIOTECA DE DOCUMENTOS (Normas/Manuais, Planilhas de Cálculo, Laudos/Medições)
-- ============================================================================

create table biblioteca (
  id uuid primary key default gen_random_uuid(),
  categoria text not null check (categoria in ('normas', 'planilhas', 'laudos')),
  titulo text not null,
  descricao text,
  fornecedor text,
  rw text,
  modelo text,
  subcategoria text,
  -- campos específicos por modelo (modelo começando com "DPT" ou "Drywall",
  -- ver MODELOS_LAUDO em lib/utils/biblioteca.ts) — só um dos dois grupos é
  -- preenchido por vez, de acordo com o modelo escolhido no formulário.
  -- DPT: tipo de instalação da vedação ("Junta seca" / "Encaixilhado") e
  -- espessura do vidro (texto livre, ex: "8mm", "6+10mm")
  tipo_instalacao text,
  espessura_vidro text,
  -- porta: só preenchido quando com_porta = true (grupo DPT)
  com_porta boolean not null default false,
  porta_material text,
  porta_espessura text,
  porta_guilhotina boolean not null default false,
  -- Drywall: espessura do montante, número (abreviado) de placas, tipo e
  -- espessura da lã — todos texto livre
  espessura_montante text,
  numero_placas text,
  tipo_la text,
  espessura_la text,
  -- nulos = item "pendente", cadastrado sem arquivo ainda (upload feito depois)
  nome_arquivo text,
  caminho_storage text,
  tamanho_bytes int,
  -- item com ferramenta interativa embutida (ex: 'calculo_tr' abre a
  -- calculadora de T60 em vez do modal padrão de detalhe/download)
  ferramenta text,
  created_at timestamptz default now()
);


-- ============================================================================
-- 2b. CALCULADORA DE TEMPO DE REVERBERAÇÃO (TR / T60)
-- ============================================================================
--
-- Versão interativa da planilha "Cálculo de TR" (aberta a partir do item de
-- mesmo nome em Planilhas de Cálculo, via biblioteca.ferramenta = 'calculo_tr').
-- Reproduz as fórmulas da planilha original (Sabine, Eyring, curvas-alvo por
-- tipo de ambiente e faixas de tolerância Everest & Pohlmann) — ver lib/utils/tr.ts.

-- Biblioteca de materiais (coeficientes de absorção por banda de oitava),
-- importada da aba "Biblioteca de materiais" da planilha original. Editores
-- podem cadastrar materiais próprios (categoria livre, ex: "Meus Materiais").
create table tr_materiais (
  id uuid primary key default gen_random_uuid(),
  categoria text not null,
  nome text not null,
  -- 'coef_area': coeficiente de absorção (0-1+), multiplicado pela área da
  -- superfície. 'sabins_por_pessoa': absorção equivalente direta por pessoa
  -- (m² sabin), multiplicada pela lotação — só usado por materiais de público.
  unidade text not null default 'coef_area' check (unidade in ('coef_area', 'sabins_por_pessoa')),
  coef_125 numeric(5,3) not null,
  coef_250 numeric(5,3) not null,
  coef_500 numeric(5,3) not null,
  coef_1000 numeric(5,3) not null,
  coef_2000 numeric(5,3) not null,
  coef_4000 numeric(5,3) not null,
  created_at timestamptz default now()
);

create index idx_tr_materiais_categoria on tr_materiais(categoria);

-- Um cálculo salvo (um "Ambiente"). Guarda só os parâmetros de entrada —
-- Sabine, Eyring, curva-alvo e faixas de tolerância são recalculados no
-- cliente (lib/utils/tr.ts) a partir daqui + das superfícies cadastradas.
create table tr_calculos (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete set null,
  cliente text,
  ambiente text not null,
  comprimento numeric(6,2),
  largura numeric(6,2),
  altura numeric(6,2),
  volume numeric(10,2) not null,
  temperatura numeric(4,1) not null default 25,
  tipo_som text not null check (tipo_som in ('voz', 'musica')),
  tipo_ambiente text not null check (tipo_ambiente in (
    'estudio_radio_voz', 'anfiteatro_voz', 'teatros', 'igrejas_fala', 'igrejas_musica',
    'salas_concerto_classico', 'salas_concerto_romantico', 'salas_aula', 'restaurantes',
    'home_theater_cinema', 'personalizado'
  )),
  tr_alvo_1khz_personalizado numeric(5,3),
  lotacao_total int,
  material_publico_id uuid references tr_materiais(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_tr_calculos_projeto on tr_calculos(projeto_id);

-- Superfícies de cada cenário (situação atual / projeto proposto). A
-- ocupação (0/50/100%) não é salva por linha — é recalculada ao vivo na tela
-- a partir de tr_calculos.lotacao_total + material_publico_id, só no cenário
-- "proposta".
create table tr_calculo_superficies (
  id uuid primary key default gen_random_uuid(),
  calculo_id uuid not null references tr_calculos(id) on delete cascade,
  cenario text not null check (cenario in ('atual', 'proposta')),
  material_id uuid not null references tr_materiais(id),
  descricao text,
  area numeric(8,2) not null check (area > 0),
  ordem int not null default 0,
  created_at timestamptz default now()
);

create index idx_tr_calculo_superficies_calculo on tr_calculo_superficies(calculo_id);


-- ============================================================================
-- 2c. FLUXO DE TRABALHO (etapas com SLA, por projeto)
-- ============================================================================
--
-- Tipos de fluxo de trabalho (moldes nomeados) — ex: "Relatório de Medições
-- Acústicas", "Relatório de Consultoria Acústica". sla_dias é o prazo TOTAL
-- do fluxo (não por etapa). Editável em Painéis (só editor).
create table fluxo_modelos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  sla_dias int not null check (sla_dias > 0),
  created_at timestamptz default now()
);

-- Etapas de cada tipo de fluxo — só a ordem/sequência; o prazo é único pro
-- fluxo inteiro (fluxo_modelos.sla_dias), não por etapa.
create table fluxo_modelo_etapas (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid not null references fluxo_modelos(id) on delete cascade,
  nome text not null,
  ordem int not null,
  created_at timestamptz default now()
);

create index idx_fluxo_modelo_etapas_modelo on fluxo_modelo_etapas(modelo_id);

-- Instância de um fluxo de trabalho em um projeto. Um projeto pode ter
-- VÁRIAS instâncias ao mesmo tempo (ex: duas vistorias do mesmo tipo em
-- momentos diferentes) — cada uma com seu próprio nome (começa com o nome
-- do tipo escolhido, editável depois pra diferenciar de outra instância do
-- mesmo tipo). sla_dias_total/data_limite_total são o prazo do fluxo como
-- um todo (snapshot do molde no momento em que foi iniciado/agendado) —
-- usados pra marcar "Atrasado" quando o fluxo ainda não foi concluído e já
-- passou do prazo total (só visual, sem notificação por fora do painel).
-- data_inicio_agendada: quando o fluxo foi agendado em vez de iniciado na
-- hora, guarda a data prevista de início; a 1a etapa só vira "em_andamento"
-- quando essa data chega.
create table fluxo_instancias (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  modelo_id uuid references fluxo_modelos(id) on delete set null,
  nome text not null,
  sla_dias_total int not null,
  data_limite_total date,
  data_inicio_agendada date,
  created_at timestamptz default now()
);

create index idx_fluxo_instancias_projeto on fluxo_instancias(projeto_id);

-- Etapas de cada instância — cópia (snapshot) das etapas do tipo de fluxo
-- escolhido; editar o molde depois não muda fluxos já em andamento. Só a
-- primeira etapa pendente fica "em_andamento" de cada vez; concluir uma
-- etapa ativa a próxima automaticamente. data_conclusao é editável mesmo
-- depois de concluída, pra corrigir a data caso tenha esquecido de marcar
-- na hora certa.
create table fluxo_projeto_etapas (
  id uuid primary key default gen_random_uuid(),
  instancia_id uuid not null references fluxo_instancias(id) on delete cascade,
  projeto_id uuid not null references projetos(id) on delete cascade,
  nome text not null,
  ordem int not null,
  status text not null default 'pendente' check (status in ('pendente', 'em_andamento', 'concluido')),
  data_inicio date,
  data_conclusao date,
  created_at timestamptz default now()
);

create index idx_fluxo_projeto_etapas_instancia on fluxo_projeto_etapas(instancia_id);
create index idx_fluxo_projeto_etapas_projeto on fluxo_projeto_etapas(projeto_id);


-- ============================================================================
-- 3. RLS — habilitar em todas as tabelas
-- ============================================================================

alter table projetos enable row level security;
alter table atividades enable row level security;
alter table avaliacoes_projetista enable row level security;
alter table notas enable row level security;
alter table reunioes enable row level security;
alter table anexos enable row level security;
alter table projeto_historico enable row level security;
alter table cronograma_etapas enable row level security;
alter table reunioes_consultores enable row level security;
alter table reunioes_consultores_tarefas enable row level security;
alter table pessoas_equipe enable row level security;
alter table reembolsos_obra enable row level security;
alter table vistoria_rascunhos enable row level security;
alter table vistoria_fornecedores enable row level security;
alter table profiles enable row level security;
alter table biblioteca enable row level security;
alter table tr_materiais enable row level security;
alter table tr_calculos enable row level security;
alter table tr_calculo_superficies enable row level security;
alter table fluxo_modelos enable row level security;
alter table fluxo_modelo_etapas enable row level security;
alter table fluxo_instancias enable row level security;
alter table fluxo_projeto_etapas enable row level security;


-- ============================================================================
-- 4. RLS — políticas (leitura pública, escrita só para editor)
-- ============================================================================

-- projetos
create policy "leitura autenticada" on projetos for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on projetos for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on projetos for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on projetos for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- atividades
create policy "leitura autenticada" on atividades for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on atividades for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on atividades for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on atividades for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- avaliacoes_projetista
create policy "leitura autenticada" on avaliacoes_projetista for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on avaliacoes_projetista for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on avaliacoes_projetista for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on avaliacoes_projetista for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- notas
create policy "leitura autenticada" on notas for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on notas for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on notas for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on notas for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- reunioes
create policy "leitura autenticada" on reunioes for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on reunioes for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on reunioes for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on reunioes for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- anexos
create policy "leitura autenticada" on anexos for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on anexos for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on anexos for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on anexos for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- projeto_historico (log de auditoria: só leitura + insert, sem
-- update/delete — o próprio gatilho insere, o app nunca edita/apaga)
create policy "leitura autenticada" on projeto_historico for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on projeto_historico for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- cronograma_etapas
create policy "leitura autenticada" on cronograma_etapas for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on cronograma_etapas for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on cronograma_etapas for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on cronograma_etapas for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- reunioes_consultores
create policy "leitura autenticada" on reunioes_consultores for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on reunioes_consultores for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on reunioes_consultores for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on reunioes_consultores for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- reunioes_consultores_tarefas
create policy "leitura autenticada" on reunioes_consultores_tarefas for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on reunioes_consultores_tarefas for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on reunioes_consultores_tarefas for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on reunioes_consultores_tarefas for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- pessoas_equipe
create policy "leitura autenticada" on pessoas_equipe for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on pessoas_equipe for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on pessoas_equipe for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on pessoas_equipe for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- reembolsos_obra
create policy "leitura autenticada" on reembolsos_obra for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on reembolsos_obra for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on reembolsos_obra for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on reembolsos_obra for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- vistoria_rascunhos
create policy "leitura autenticada" on vistoria_rascunhos for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on vistoria_rascunhos for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on vistoria_rascunhos for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on vistoria_rascunhos for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- vistoria_fornecedores
create policy "leitura autenticada" on vistoria_fornecedores for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on vistoria_fornecedores for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on vistoria_fornecedores for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on vistoria_fornecedores for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- biblioteca
create policy "leitura autenticada" on biblioteca for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on biblioteca for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on biblioteca for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on biblioteca for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- tr_materiais
create policy "leitura autenticada" on tr_materiais for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on tr_materiais for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on tr_materiais for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on tr_materiais for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- tr_calculos
create policy "leitura autenticada" on tr_calculos for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on tr_calculos for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on tr_calculos for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on tr_calculos for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- tr_calculo_superficies
create policy "leitura autenticada" on tr_calculo_superficies for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on tr_calculo_superficies for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on tr_calculo_superficies for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on tr_calculo_superficies for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- fluxo_modelos
create policy "leitura autenticada" on fluxo_modelos for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on fluxo_modelos for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on fluxo_modelos for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on fluxo_modelos for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- fluxo_modelo_etapas
create policy "leitura autenticada" on fluxo_modelo_etapas for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on fluxo_modelo_etapas for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on fluxo_modelo_etapas for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on fluxo_modelo_etapas for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- fluxo_instancias
create policy "leitura autenticada" on fluxo_instancias for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on fluxo_instancias for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on fluxo_instancias for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on fluxo_instancias for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- fluxo_projeto_etapas
create policy "leitura autenticada" on fluxo_projeto_etapas for select
  using (exists (select 1 from profiles where id = auth.uid()));
create policy "editor insere" on fluxo_projeto_etapas for insert
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor atualiza" on fluxo_projeto_etapas for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
create policy "editor apaga" on fluxo_projeto_etapas for delete
  using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));

-- profiles: qualquer pessoa LOGADA pode ler (necessário para o app checar se
-- alguém é editor). Não existe tela no app para criar/editar/apagar profiles
-- diretamente — isso é feito pelo gatilho on_auth_user_created (seção 6) ou
-- manualmente via SQL Editor (que roda como owner do banco e ignora RLS).
create policy "leitura autenticada" on profiles for select using (auth.uid() is not null);


-- ============================================================================
-- 5. STORAGE — buckets e políticas
-- ============================================================================

-- Bucket "anexos-projetos": PDFs anexados a cada projeto (aba Anexos)
insert into storage.buckets (id, name, public) values ('anexos-projetos', 'anexos-projetos', false);

create policy "Leitura autenticada anexos-projetos"
on storage.objects for select
using (bucket_id = 'anexos-projetos' and exists (select 1 from profiles where id = auth.uid()));

create policy "Editores gerenciam anexos-projetos"
on storage.objects for all
using (
  bucket_id = 'anexos-projetos'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
)
with check (
  bucket_id = 'anexos-projetos'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
);

-- Bucket "biblioteca-documentos": PDFs/Excel de Normas, Planilhas e Laudos
insert into storage.buckets (id, name, public) values ('biblioteca-documentos', 'biblioteca-documentos', false);

create policy "Leitura autenticada biblioteca-documentos"
on storage.objects for select
using (bucket_id = 'biblioteca-documentos' and exists (select 1 from profiles where id = auth.uid()));

create policy "Editores gerenciam biblioteca-documentos"
on storage.objects for all
using (
  bucket_id = 'biblioteca-documentos'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
)
with check (
  bucket_id = 'biblioteca-documentos'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
);

-- Bucket "editor-imagens": imagens coladas/soltas nos editores de texto rico
-- (anotações, reuniões, etc.)
insert into storage.buckets (id, name, public) values ('editor-imagens', 'editor-imagens', false);

create policy "Leitura autenticada editor-imagens"
on storage.objects for select
using (bucket_id = 'editor-imagens' and exists (select 1 from profiles where id = auth.uid()));

create policy "Editores gerenciam editor-imagens"
on storage.objects for all
using (
  bucket_id = 'editor-imagens'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
)
with check (
  bucket_id = 'editor-imagens'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
);

-- Bucket "logos-clientes": logo do cliente de cada projeto, mostrada perto
-- do nome do projeto nos relatórios em PDF.
insert into storage.buckets (id, name, public) values ('logos-clientes', 'logos-clientes', false);

create policy "Leitura autenticada logos-clientes"
on storage.objects for select
using (bucket_id = 'logos-clientes' and exists (select 1 from profiles where id = auth.uid()));

create policy "Editores gerenciam logos-clientes"
on storage.objects for all
using (
  bucket_id = 'logos-clientes'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
)
with check (
  bucket_id = 'logos-clientes'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
);

-- Bucket "fotos-equipe": foto de cada diretor/gerente cadastrado (ver
-- tabela pessoas_equipe).
insert into storage.buckets (id, name, public) values ('fotos-equipe', 'fotos-equipe', false);

create policy "Leitura autenticada fotos-equipe"
on storage.objects for select
using (bucket_id = 'fotos-equipe' and exists (select 1 from profiles where id = auth.uid()));

create policy "Editores gerenciam fotos-equipe"
on storage.objects for all
using (
  bucket_id = 'fotos-equipe'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
)
with check (
  bucket_id = 'fotos-equipe'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
);

-- Bucket "reembolsos-obras": os 3 comprovantes em PDF de cada pedido de
-- reembolso (ida p/ obra, volta da obra, ida/volta p/ casa).
insert into storage.buckets (id, name, public) values ('reembolsos-obras', 'reembolsos-obras', false);

create policy "Leitura autenticada reembolsos-obras"
on storage.objects for select
using (bucket_id = 'reembolsos-obras' and exists (select 1 from profiles where id = auth.uid()));

create policy "Editores gerenciam reembolsos-obras"
on storage.objects for all
using (
  bucket_id = 'reembolsos-obras'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
)
with check (
  bucket_id = 'reembolsos-obras'
  and exists (select 1 from profiles where id = auth.uid() and role = 'editor')
);


-- ============================================================================
-- 6. Acesso restrito ao domínio @awnet.com.br
-- ============================================================================
--
-- Só quem faz login com e-mail @awnet.com.br tem acesso a alguma informação
-- do site (todas as tabelas exigem "exists (select 1 from profiles where
-- id = auth.uid())" para leitura — sem login, sem linha em profiles, zero
-- acesso). O gatilho abaixo cria automaticamente a linha em profiles como
-- "viewer" sempre que uma conta @awnet.com.br é criada em Authentication >
-- Users, e já marca milena.lopes@awnet.com.br como "editor".
--
-- create or replace function public.handle_new_user()
-- returns trigger
-- language plpgsql
-- security definer set search_path = public
-- as $$
-- begin
--   if new.email ilike '%@awnet.com.br' then
--     insert into public.profiles (id, email, role)
--     values (
--       new.id,
--       new.email,
--       case when lower(new.email) = 'milena.lopes@awnet.com.br' then 'editor' else 'viewer' end
--     )
--     on conflict (id) do update set email = excluded.email;
--   end if;
--   return new;
-- end;
-- $$;
--
-- drop trigger if exists on_auth_user_created on auth.users;
-- create trigger on_auth_user_created
--   after insert on auth.users
--   for each row execute function public.handle_new_user();
--
-- Pra promover alguém a editor manualmente (fora do padrão acima):
--
-- update profiles set role = 'editor' where email = 'email-da-pessoa@awnet.com.br';
-- ============================================================================


-- ============================================================================
-- 7. Histórico de etapa e status (aba "Histórico" do projeto)
-- ============================================================================
--
-- Sempre que a etapa ou o status de um projeto muda, o gatilho abaixo
-- registra a transição em projeto_historico automaticamente — não depende
-- de nenhuma tela do app lembrar de gravar isso.

create or replace function public.registrar_mudancas_projeto()
returns trigger
language plpgsql
as $$
begin
  if new.etapa is distinct from old.etapa then
    insert into public.projeto_historico (projeto_id, campo, valor_anterior, valor_novo)
    values (new.id, 'etapa', old.etapa, new.etapa);
  end if;
  if new.status is distinct from old.status then
    insert into public.projeto_historico (projeto_id, campo, valor_anterior, valor_novo)
    values (new.id, 'status', old.status, new.status);
  end if;
  return new;
end;
$$;

drop trigger if exists on_projeto_mudou on projetos;
create trigger on_projeto_mudou
  after update on projetos
  for each row execute function public.registrar_mudancas_projeto();
-- ============================================================================
