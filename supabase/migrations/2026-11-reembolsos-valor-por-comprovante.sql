-- Cada comprovante (ida/volta/casa) passa a ter o próprio valor lançado, e
-- o valor total do pedido vira automático (soma dos 3). Seguro para rodar
-- de novo.

alter table reembolsos_obra add column if not exists valor_ida numeric(12, 2) not null default 0 check (valor_ida >= 0);
alter table reembolsos_obra add column if not exists valor_volta numeric(12, 2) not null default 0 check (valor_volta >= 0);
alter table reembolsos_obra add column if not exists valor_casa numeric(12, 2) not null default 0 check (valor_casa >= 0);

alter table reembolsos_obra drop column if exists valor;
alter table reembolsos_obra add column if not exists valor numeric(12, 2)
  generated always as (valor_ida + valor_volta + valor_casa) stored;
