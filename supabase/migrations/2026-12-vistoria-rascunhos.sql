-- Rascunho em andamento da ferramenta "Vistoria Acústica (WhatsApp)": salvo
-- automaticamente enquanto o usuário revisa as ocorrências, pra não perder
-- o trabalho se fechar a tela ou precisar ajustar algo depois. Um rascunho
-- por projeto; "fotos" guarda cada foto como data URL (base64) direto no
-- jsonb, sem precisar de bucket de storage. Seguro para rodar de novo.

create table if not exists vistoria_rascunhos (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade not null unique,
  data text,
  itens jsonb not null default '[]'::jsonb,
  fotos jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);

alter table vistoria_rascunhos enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'vistoria_rascunhos' and policyname = 'leitura autenticada'
  ) then
    create policy "leitura autenticada" on vistoria_rascunhos for select
      using (exists (select 1 from profiles where id = auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'vistoria_rascunhos' and policyname = 'editor insere'
  ) then
    create policy "editor insere" on vistoria_rascunhos for insert
      with check (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'vistoria_rascunhos' and policyname = 'editor atualiza'
  ) then
    create policy "editor atualiza" on vistoria_rascunhos for update
      using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'vistoria_rascunhos' and policyname = 'editor apaga'
  ) then
    create policy "editor apaga" on vistoria_rascunhos for delete
      using (exists (select 1 from profiles where id = auth.uid() and role = 'editor'));
  end if;
end $$;
