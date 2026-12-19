-- Rascunhos privados. Nenhuma rotina de envio ou publicação.
create table public.ug_divulgacao (
  id text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
  content jsonb not null check (jsonb_typeof(content)='object' and octet_length(content::text)<50000),
  status text not null default 'draft' check (status in ('draft','approved','archived')),
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  approved_at timestamptz
);
alter table public.ug_divulgacao enable row level security;
revoke all on public.ug_divulgacao from public, anon, authenticated;
grant select, insert(id,content), update(content,status) on public.ug_divulgacao to authenticated;
create policy "Gestão privada" on public.ug_divulgacao for all to authenticated
  using ((select private.is_library_owner(auth.uid())))
  with check ((select private.is_library_owner(auth.uid())));

create function private.ug_revisar_divulgacao() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.content is distinct from old.content then new.status := 'draft'; end if;
  new.revision := old.revision+1;
  new.updated_at := now();
  new.approved_at := case when new.status='approved' then now() else null end;
  return new;
end $$;
revoke all on function private.ug_revisar_divulgacao() from public, anon, authenticated;
create trigger revisar_divulgacao before update on public.ug_divulgacao
for each row execute function private.ug_revisar_divulgacao();
