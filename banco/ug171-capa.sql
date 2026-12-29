begin;
-- ug171 · estado operacional, acessível somente pelas rotinas abaixo
create table if not exists private.ug_cover_age (
  section text not null check(section in ('news','video','mira')),
  item text not null,
  started date not null,
  batch uuid,
  notified_at timestamptz,
  primary key(section,item)
);
alter table private.ug_cover_age enable row level security;
revoke all on private.ug_cover_age from public, anon, authenticated, service_role;
-- ug171 · Só contam escolhas explícitas. Nunca usar a data de publicação da matéria.
create or replace function private.ug_cover_sync(area text) returns void
language plpgsql set search_path = '' as $$
declare
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  ids text[];
begin
  if area='mira' then
    select array_agg(x->>'id') into ids from public.ug_mira m, jsonb_array_elements(m.escolhas) x
      where x->>'id' is not null;
  elsif area='video' then
    select array_agg(url) into ids from public.ug_editorial_links where video and slot is not null;
  elsif area='news' then
    select array_agg(url) into ids from public.pinned_news;
  else raise exception 'Área desconhecida'; end if;
  delete from private.ug_cover_age where section=area and not (item=any(coalesce(ids,'{}'::text[])));
  insert into private.ug_cover_age(section,item,started)
    select area,k,coalesce((n.pinned_at at time zone 'America/Sao_Paulo')::date,today)
    from unnest(ids) k left join public.pinned_news n on area='news' and n.url=k
    on conflict(section,item) do nothing;
end $$;
revoke all on function private.ug_cover_sync(text) from public, anon, authenticated, service_role;

create or replace function private.ug_cover_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.ug_cover_sync(tg_argv[0]);
  return null;
end $$;
revoke all on function private.ug_cover_change() from public, anon, authenticated, service_role;

create or replace function private.ug_cover_dates() returns table(section text,item text,started date)
language sql stable security definer set search_path = '' as $$
  select a.section,a.item,a.started from private.ug_cover_age a
    where (select private.is_library_owner(auth.uid())) is true
$$;
revoke all on function private.ug_cover_dates() from public, anon, authenticated, service_role;
grant execute on function private.ug_cover_dates() to authenticated;

create or replace function public.ug_cover_dates() returns table(section text,item text,started date)
language sql stable security invoker set search_path = '' as $$
  select * from private.ug_cover_dates()
$$;
revoke all on function public.ug_cover_dates() from public, anon, authenticated, service_role;
grant execute on function public.ug_cover_dates() to authenticated;

-- Reserva atômica. A confirmação de um lote antigo nunca alcança uma nova fixação.
create or replace function public.ug_cover_due(ticket uuid, series jsonb default '{}'::jsonb)
returns table(section text,title text,days integer)
language sql security definer set search_path = '' as $$
  with due as (
    select a.section,a.item,
      case a.section when 'news' then coalesce(n.annotation->>'headline',n.title)
        when 'video' then coalesce(v.annotation->>'headline',v.title)
        else coalesce(w.title,case when a.item like 'series:%' then series->>a.item end) end as title,
      (now() at time zone 'America/Sao_Paulo')::date-a.started as days
    from private.ug_cover_age a
    left join public.pinned_news n on a.section='news' and n.url=a.item
    left join public.ug_editorial_links v on a.section='video' and v.video and v.slot is not null and v.url=a.item
    left join public.ug_linkable w on a.section='mira' and w.id=a.item
    where a.notified_at is null and a.batch is null and ticket is not null
  )
  update private.ug_cover_age a set batch=ticket from due d
    where a.section=d.section and a.item=d.item and a.batch is null and a.notified_at is null
      and d.days>=11 and d.title is not null
    returning a.section,d.title,d.days
$$;
revoke all on function public.ug_cover_due(uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_cover_due(uuid,jsonb) to service_role;

create or replace function public.ug_cover_finish(ticket uuid,accepted boolean) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update private.ug_cover_age set batch=null,notified_at=case when accepted then now() end
      where batch=ticket and accepted is not null returning 1
  ) select exists(select from done)
$$;
revoke all on function public.ug_cover_finish(uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.ug_cover_finish(uuid,boolean) to service_role;
-- ug171 · ug_set_highlights esvazia todos os slots antes de reordenar os vídeos.
-- Observar a seleção final da transação, sem reiniciar o prazo de quem ficou.
drop trigger if exists ug_age_videos on public.ug_editorial_links;
create constraint trigger ug_age_videos after insert or update of slot,video,url or delete on public.ug_editorial_links
  deferrable initially deferred for each row execute function private.ug_cover_change('video');
drop trigger if exists ug_age_news on public.pinned_news;
create trigger ug_age_news after insert or update of url or delete on public.pinned_news
  for each statement execute function private.ug_cover_change('news');
drop trigger if exists ug_age_mira on public.ug_mira;
create trigger ug_age_mira after insert or update of escolhas or delete on public.ug_mira
  for each statement execute function private.ug_cover_change('mira');
select private.ug_cover_sync('mira'),private.ug_cover_sync('news'),private.ug_cover_sync('video');
CREATE OR REPLACE FUNCTION private.cp_monitor()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare cur private.cp_health; res net._http_response;
begin
 select * into cur from private.cp_health;
 if cur.instagram_request is not null and cur.instagram_at <now()-interval '3 minutes' then
    select * into res from net._http_response where id=cur.instagram_request;
    update private.cp_health set instagram_request=null,instagram_error=case when res.status_code=200 then coalesce(res.content::jsonb->'errors','[]'::jsonb)<>'[]'::jsonb else true end where singleton;
 end if;
 if to_char(now() at time zone 'America/Sao_Paulo','HH24:MI')='14:00' then perform private.cp_ping('check'); end if;
exception when others then
 update private.cp_health set instagram_request=null,instagram_error=true where singleton;
 if to_char(now() at time zone 'America/Sao_Paulo','HH24:MI')='14:00' then perform private.cp_ping('check'); end if;
end $function$;
revoke all on function private.cp_monitor() from public, anon, authenticated, service_role;

select cron.alter_job(jobid, schedule:='0 17 * * 1') from cron.job where jobname='contraponto-resumo-semanal';
select cron.alter_job(jobid, schedule:='0 17 * * 1,4') from cron.job where jobname='ug-pauta';
select cron.alter_job(jobid, schedule:='0 * * * *') from cron.job where jobname='ug-monitor';
commit;
