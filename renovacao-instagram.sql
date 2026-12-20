-- Executar depois de publicacao.sql. Somente o servidor acompanha a validade.
create table public.ug_ig_access (
  profile text primary key check (profile = 'universo.gryphon'),
  expires_at timestamptz not null,
  estimated boolean not null default true,
  credential_id text,
  checked_at timestamptz,
  status text not null default 'pending',
  last_notice text,
  locked_until timestamptz not null default 'epoch'
);
alter table public.ug_ig_access enable row level security;
create policy "Sem acesso pelo site" on public.ug_ig_access as restrictive for all to anon, authenticated using (false) with check (false);
revoke all on public.ug_ig_access from public, anon, authenticated, service_role;
grant select, update on public.ug_ig_access to service_role;

-- Primeiro vínculo em 19/12/2026, às 21h50 em Brasília. Margem conservadora.
insert into public.ug_ig_access (profile, expires_at)
values ('universo.gryphon', timestamptz '2026-12-19 21:50:00-03' + interval '60 days');

create function private.ug_verificar_acesso() returns bigint
language sql security invoker set search_path='' as $$
 select net.http_post(
   url:='https://yasqxdskeawmpexwwmjj.supabase.co/functions/v1/ug-instagram',
   headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',
     (select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
   body:='{"action":"maintenance"}'::jsonb, timeout_milliseconds:=60000
 );
$$;
revoke all on function private.ug_verificar_acesso() from public, anon, authenticated;
-- 09h e 15h de Brasília. A segunda execução também cobre falhas de envio.
select cron.schedule('ug-ig-acesso','0 12,18 * * *','select private.ug_verificar_acesso()');
