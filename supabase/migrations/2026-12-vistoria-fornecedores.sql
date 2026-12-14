-- Cadastro de fornecedores digitados na Vistoria Acústica (WhatsApp): cada
-- nome novo digitado no campo "fornecedor" de uma ocorrência fica salvo
-- aqui, virando sugestão pras próximas vistorias. Seguro para rodar de novo.

create table if not exists vistoria_fornecedores (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  created_at timestamptz default now()
);

alter table vistoria_fornecedores enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'vistoria_fornecedores' and policyname = 'leitura autenticada'
  ) then
    create policy "leitura autenticada" on vistoria_fornecedores for select
      using (exists (select 1 from profiles where id = auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'vistoria_fornecedores' and policyname = 'editor insere'
  ) then
    create policy "editor insere" on vistoria_fornecedores for insert
      with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'vistoria_fornecedores' and policyname = 'editor atualiza'
  ) then
    create policy "editor atualiza" on vistoria_fornecedores for update
      using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'vistoria_fornecedores' and policyname = 'editor apaga'
  ) then
    create policy "editor apaga" on vistoria_fornecedores for delete
      using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;
end $$;
