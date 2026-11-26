-- Controle de pedidos de reembolso de viagem a obra (aba "Reembolsos").
-- "data" é o mês/dia de referência da viagem (usado pro resumo mensal por
-- mês); data_recebimento só é preenchida quando o status vira "recebido".
-- Seguro para rodar de novo.

create table if not exists reembolsos_obra (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade not null,
  valor numeric(12, 2) not null default 0 check (valor >= 0),
  data date not null default current_date,
  status text not null default 'pendente' check (status in ('pendente', 'lancado', 'recebido')),
  data_recebimento date,
  comprovante_ida_storage text,
  comprovante_volta_storage text,
  comprovante_casa_storage text,
  created_at timestamptz default now()
);

alter table reembolsos_obra enable row level security;

insert into storage.buckets (id, name, public)
select 'reembolsos-obras', 'reembolsos-obras', false
where not exists (select 1 from storage.buckets where id = 'reembolsos-obras');

do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'reembolsos_obra' and policyname = 'leitura autenticada'
  ) then
    create policy "leitura autenticada" on reembolsos_obra for select
      using (exists (select 1 from profiles where id = auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'reembolsos_obra' and policyname = 'editor insere'
  ) then
    create policy "editor insere" on reembolsos_obra for insert
      with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'reembolsos_obra' and policyname = 'editor atualiza'
  ) then
    create policy "editor atualiza" on reembolsos_obra for update
      using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'reembolsos_obra' and policyname = 'editor apaga'
  ) then
    create policy "editor apaga" on reembolsos_obra for delete
      using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'objects' and policyname = 'Leitura autenticada reembolsos-obras'
  ) then
    create policy "Leitura autenticada reembolsos-obras"
    on storage.objects for select
    using (bucket_id = 'reembolsos-obras' and exists (select 1 from profiles where id = auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'objects' and policyname = 'Editores gerenciam reembolsos-obras'
  ) then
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
  end if;
end $$;
