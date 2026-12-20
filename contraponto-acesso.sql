-- Depois de renovacao-instagram.sql e rotacao-instagram.sql.
alter table public.ug_ig_access
  drop constraint ug_ig_access_profile_check,
  add constraint ug_ig_access_profile_check check (profile in ('universo.gryphon','fabiosouza.psi')),
  alter column expires_at drop not null;
-- A Meta informa a validade na primeira consulta. Nenhum prazo é presumido.
insert into public.ug_ig_access(profile) values ('fabiosouza.psi');

create function private.cp_verificar_acesso() returns bigint
language sql security invoker set search_path='' as $$
 select net.http_post(
   url:='https://yasqxdskeawmpexwwmjj.supabase.co/functions/v1/ug-instagram',
   headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',
     (select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
   body:='{"action":"contraponto-access"}'::jsonb, timeout_milliseconds:=75000
 );
$$;
revoke all on function private.cp_verificar_acesso() from public, anon, authenticated;
-- 08h e 15h de Brasília. Antes da importação semanal das 09h de segunda.
select cron.schedule('cp-ig-acesso','0 11,18 * * *','select private.cp_verificar_acesso()');
