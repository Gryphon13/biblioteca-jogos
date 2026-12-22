-- Não armazenar o cabeçalho de autorização na fila compartilhada do pg_net.
create schema ug_dispatch;
revoke all on schema ug_dispatch from public, anon, authenticated;
create extension http with schema ug_dispatch;
revoke all on all functions in schema ug_dispatch from public, anon, authenticated;

create function ug_dispatch.refresh_portal() returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  pat text;
  code integer;
  minute_tag text := to_char(now() at time zone 'UTC','MI');
begin
  if minute_tag not in ('12','42') then return; end if;
  select decrypted_secret into pat from vault.decrypted_secrets where name='ug_portal_actions';
  if nullif(trim(pat),'') is null then return; end if;
  begin
    perform ug_dispatch.http_set_curlopt('CURLOPT_TIMEOUT_MS','10000');
    select status into code from ug_dispatch.http((
      'POST',
      'https://api.github.com/repos/Gryphon13/biblioteca-jogos/actions/workflows/portal.yml/dispatches',
      array[ug_dispatch.http_header('Authorization','Bearer '||trim(pat)),
            ug_dispatch.http_header('User-Agent','Universo-Gryphon'),
            ug_dispatch.http_header('Accept','application/vnd.github+json')],
      'application/json',
      json_build_object('ref','main','inputs',json_build_object('rodada',minute_tag))::text
    )::ug_dispatch.http_request);
  exception when others then
    raise exception 'Falha na chamada do agendamento do portal';
  end;
  if code is null or code not between 200 and 299 then
    raise exception 'GitHub recusou o agendamento do portal (HTTP %)', code;
  end if;
end $$;
revoke all on function ug_dispatch.refresh_portal() from public,anon,authenticated;
select cron.schedule('ug-portal','12,42 * * * *','select ug_dispatch.refresh_portal()');
