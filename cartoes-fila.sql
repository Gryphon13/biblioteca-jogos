create table ug_dispatch.cards_queue (id boolean primary key default true check(id),changed timestamptz default now());
alter table ug_dispatch.cards_queue enable row level security;
revoke all on ug_dispatch.cards_queue from public,anon,authenticated;
create function ug_dispatch.ask_cards() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into ug_dispatch.cards_queue values(true,clock_timestamp()) on conflict(id) do update set changed=excluded.changed;
 return null;
end $$;
revoke all on function ug_dispatch.ask_cards() from public,anon,authenticated;
create trigger ng_request_preview after insert or update or delete on public.ug_links for each statement execute function ug_dispatch.ask_cards();
create trigger ng_edit_preview after insert or update or delete on public.ug_preview_cards for each statement execute function ug_dispatch.ask_cards();
create function ug_dispatch.refresh_cards() returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  pat text;
  code integer;
  pending timestamptz;
begin
  select changed into pending from ug_dispatch.cards_queue; if pending is null then return; end if;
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
end $$;
revoke all on function ug_dispatch.refresh_cards() from public,anon,authenticated;
select cron.schedule('ug-cards-queue','* * * * *','select ug_dispatch.refresh_cards()');
