-- Planta do andar na Vistoria Acústica (WhatsApp): cada rascunho guarda
-- também as plantas enviadas (uma por andar), pra não perder nada se a
-- tela fechar antes de salvar no projeto. Seguro para rodar de novo.

alter table vistoria_rascunhos add column if not exists plantas jsonb not null default '{}'::jsonb;
