-- Depois de banco/ e grifo-nosso.sql. Reutiliza a fila e a tarefa de cartões.
CREATE OR REPLACE FUNCTION ug_dispatch.ask_cards()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 -- Após o aceite do GitHub, o gerador ainda precisa gravar as páginas no Git.
 insert into ug_dispatch.cards_queue as q values(true,clock_timestamp()+
   case when tg_table_name='preview_queue' then interval '90 seconds' else interval '0' end)
   on conflict(id) do update set changed=greatest(q.changed,excluded.changed);
 return null;
end $function$;
revoke all on function ug_dispatch.ask_cards() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION ug_dispatch.refresh_cards()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  pat text;
  code integer;
  pending timestamptz;
begin
  select changed into pending from ug_dispatch.cards_queue; if pending is null or pending>clock_timestamp() then return; end if;
  select decrypted_secret into pat from vault.decrypted_secrets where name='ug_nogrifo_actions';
  if nullif(trim(pat),'') is null then return; end if;
  begin
    perform ug_dispatch.http_set_curlopt('CURLOPT_TIMEOUT_MS','10000');
    select status into code from ug_dispatch.http((
      'POST',
      'https://api.github.com/repos/Gryphon13/nogrifo/actions/workflows/cartoes.yml/dispatches',
      array[ug_dispatch.http_header('Authorization','Bearer '||trim(pat)),
            ug_dispatch.http_header('User-Agent','Universo-Gryphon'),
            ug_dispatch.http_header('Accept','application/vnd.github+json')],
      'application/json',
      json_build_object('ref','main')::text
    )::ug_dispatch.http_request);
  exception when others then
    raise exception 'Falha na chamada do pedido de prévias';
  end;
  if code is null or code not between 200 and 299 then
    raise exception 'GitHub recusou o pedido de prévias (HTTP %)', code;
  end if;
 delete from ug_dispatch.cards_queue where changed=pending;
end $function$;
revoke all on function ug_dispatch.refresh_cards() from public, anon, authenticated, service_role;

-- refresh_preview só remove o pedido que o GitHub aceitou.
drop trigger if exists ng_after_preview on ug_dispatch.preview_queue;
create trigger ng_after_preview after delete on ug_dispatch.preview_queue
 for each row execute function ug_dispatch.ask_cards();
