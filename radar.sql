-- Só os campos públicos da última seleção efetivamente enviada, nunca rascunhos.
create or replace function private.latest_radar() returns jsonb
language sql stable security definer set search_path='' as $$
  with latest as (
    select d.content, j.updated
      from public.ug_envios j join public.ug_divulgacao d on j.post=d.id and j.revision=d.revision
     where j.state='sent' and d.id like 'agenda-%' and d.content->>'section'='#lancamentos'
       and jsonb_typeof(d.content->'items')='array'
     order by j.updated desc limit 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('title',left(x->>'title',140),
     'tag',left(x->>'tag',125),'year',extract(year from updated at time zone 'America/Sao_Paulo'),
     'month',extract(month from updated at time zone 'America/Sao_Paulo')) order by n),'[]'::jsonb)
  from latest cross join lateral jsonb_array_elements(content->'items') with ordinality as games(x,n)
  where n<=5 and length(x->>'title')>0
$$;
create or replace function public.latest_radar() returns jsonb language sql stable security invoker set search_path='' as $$
  select private.latest_radar()
$$;
revoke all on function private.latest_radar(),public.latest_radar() from public;
grant execute on function private.latest_radar(),public.latest_radar() to anon,authenticated,service_role;
alter table public.ug_links drop constraint ug_links_target_check,
  add constraint ug_links_target_check check(length(target)<=250 and target ~ '^#(inicio|analises|games|games-biblioteca|biblioteca|colecoes|livros|mesa|indica|escolhas|comunidade|contato|sobre|lancamentos(/radar)?|ofertas(/(psn|xbox|steam|nintendo|humble))?|contraponto(/(ensaios|trilhas|autor|ler/[A-Za-z0-9_-]+))?|obra/[^[:cntrl:]#?]+)$');
insert into public.ug_links(slug,title,target) values ('radar','No radar · Última seleção','#lancamentos/radar')
on conflict(slug) do nothing;
