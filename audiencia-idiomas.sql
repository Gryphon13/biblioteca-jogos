-- Após grupos.sql. O código do idioma só acompanha a primeira página da visita.
alter table private.ug_detail drop constraint ug_detail_metric_check,
  add constraint ug_detail_metric_check check (metric in
    ('hour','placement','article','game','album','book','board','indie','language'));

CREATE OR REPLACE FUNCTION private.ug_count(section_key text, first_source text, lang_key text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  country text:=upper(hdr->>'cf-ipcountry');
  placement text:=case when first_source in ('ig-bio','ig-pessoal','ig-profissional','ig-gryphon') then first_source end;
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if placement is not null then first_source:='instagram'; end if;
  if coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or section_key is null or section_key not in
      ('inicio','analises','favoritos','lancamentos','ofertas','games','biblioteca','colecoes','livros','mesa','sobre','escolhas','indica','comunidade','contraponto','contato')
     or first_source not in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app')
     or (auth.uid() is not null and private.is_library_owner(auth.uid())) then return;
  end if;
  if country is null or country !~ '^[A-Z]{2}$' or country in ('XX','ZZ') then country:='??'; end if;
  insert into private.ug_traffic(day,metric,bucket,hits)
  select today,t.m,t.k,1 from (values
    ('page',section_key), ('origin',first_source),('country',country)
  ) as t(m,k) where t.m='page' or first_source is not null
  order by t.m,t.k
  on conflict(day,metric,bucket) do update set hits=private.ug_traffic.hits+1;
  if first_source is not null then
    insert into private.ug_detail(day,metric,bucket,hits)
    select today,m,k,1 from (values
      ('hour',to_char(now() at time zone 'America/Sao_Paulo','HH24')),
      ('placement',placement),
      ('language',case when lang_key is null then null when lang_key ~ '^[a-z]{2,3}$' then lang_key else 'und' end)
    ) as v(m,k) where k is not null order by m
    on conflict(day,metric,bucket) do update set hits=private.ug_detail.hits+1;
  end if;
end $function$;

-- Clientes anteriores e páginas seguintes continuam usando os mesmos dois argumentos.
create or replace function private.ug_count(section_key text, first_source text)
returns void language sql security invoker set search_path='' as $$
  select private.ug_count(section_key,first_source,null);
$$;

create or replace function public.ug_count(section_key text, first_source text, lang_key text)
returns void language sql security invoker set search_path='' as $$
  select private.ug_count(section_key,first_source,lang_key);
$$;
revoke all on function private.ug_count(text,text,text),public.ug_count(text,text,text) from public;
grant execute on function private.ug_count(text,text,text),public.ug_count(text,text,text) to anon,authenticated;

-- O intervalo precisa valer também para os comparativos e as divulgações.
CREATE OR REPLACE FUNCTION private.ug_report(days integer)
 RETURNS TABLE(metric text, bucket text, hits bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
    raise exception 'Somente para a curadoria' using errcode='42501';
  end if;
  if days is null or days not in (1,7,21,30,90) then raise exception 'Período inválido'; end if;
  return query select t.metric,t.bucket,sum(t.hits)::bigint from private.ug_traffic t
    where t.day between today-(days-1) and today group by 1,2 order by 1,3 desc,2;
end $function$;

CREATE OR REPLACE FUNCTION private.ug_dashboard(days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
  first_day date:=today-days+1;
begin
  if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
    raise exception 'Somente para a curadoria' using errcode='42501';
  end if;
  if days is null or days not in (1,7,21,30,90) then raise exception 'Período inválido'; end if;
  return jsonb_build_object(
    'totals',(select jsonb_agg(t) from private.ug_report(days) t),
    'since',(select min(day) from private.ug_traffic),
    'details_since',(select min(day) from private.ug_detail),
    'daily',(select jsonb_agg(d order by d.day) from (
      select first_day-i as day,coalesce(sum(hits) filter(where metric='origin'),0) as visits,
        coalesce(sum(hits) filter(where metric='page'),0) as views
      from generate_series(1-days,days) as i
      left join private.ug_traffic on day=first_day-i group by 1
    ) d),
    'items',(with totals as (
      select metric,bucket,sum(hits) as hits from private.ug_detail where day between first_day and today group by 1,2
    ), named as (
      select t.metric,case t.metric
        when 'article' then a.content->>'title'
        when 'game' then g.data->>'title'
        when 'book' then w.title
        when 'album' then concat_ws(' · ',w.title,w.creator)
        when 'board' then w.title
        else t.bucket end as label,t.hits
      from totals t
      left join public.cp_articles a on t.metric='article' and a.id=t.bucket and a.status='published'
      left join public.game_cards g on g.id=case when t.metric='game' then t.bucket::uuid end
      left join public.works w on t.metric in ('album','book','board') and w.id=t.bucket and w.published
    ), ranked as (
      select metric,label,sum(hits) hits from named where nullif(label,'') is not null group by 1,2
    ) select jsonb_agg(r order by hits desc,label) from ranked r)
  );
end $function$;

CREATE OR REPLACE FUNCTION private.ug_shares(days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
   raise exception 'Somente para a curadoria' using errcode='42501';
 end if;
 if days is null or days not in (1,7,21,30,90) then raise exception 'Período inválido'; end if;
 return (with counts as (
   select method,category,label,sum(hits) hits from private.ug_share_counts
   where day between today-days+1 and today group by method,category,label
 ), actions as (
   select * from counts where method in ('native','copy','whatsapp')
 ), ranking as (
   select category,label,sum(hits) hits from actions group by category,label order by hits desc,label,category limit 25
 ), owner_totals as (
   select category,label,sum(hits) hits,coalesce(sum(hits) filter(where method='owner_wa'),0) wa
   from counts where method in ('owner','owner_wa') group by category,label
 ), owner_top as (
   select category,label,hits from owner_totals order by hits desc,label,category limit 25
 ), wa_top as (
   select category,label,wa as hits from owner_totals where wa>0 order by wa desc,label,category limit 25
 ), group_items as (
   select code,category,label,sum(hits) hits from private.ug_wa_counts
   where day between today-days+1 and today group by code,category,label
 ), group_totals as (
   select code,sum(hits) hits,jsonb_agg(jsonb_build_object('category',category,'label',label,'hits',hits)
     order by hits desc,label,category) filter(where pos<=10) items
   from (select *,row_number() over(partition by code order by hits desc,label,category) pos from group_items) t
   group by code
 ), groups_report as (
   select g.name,g.active,coalesce(t.hits,0) hits,t.items from private.ug_wa_groups g
   left join group_totals t using(code) where g.active or t.hits>0
 ), landings as (
   select category,label,hits from counts where method='visit' order by hits desc,label,category limit 25
 )
 select jsonb_build_object(
  'methods',(select jsonb_object_agg(method,hits) from (select method,sum(hits) hits from actions group by method) m),
  'owner_visits',(select coalesce(sum(hits),0) from owner_totals),
  'owner_whatsapp',(select coalesce(sum(wa),0) from owner_totals),
  'owner_landings',(select jsonb_agg(o order by hits desc,label,category) from owner_top o),
  'whatsapp_landings',(select jsonb_agg(w order by hits desc,label,category) from wa_top w),
  'wa_groups',(select coalesce(jsonb_agg(g order by hits desc,lower(name)),'[]') from groups_report g),
  'visits',(select coalesce(sum(hits),0) from counts where method='visit'),
  'landings',(select jsonb_agg(l order by hits desc,label,category) from landings l),
  'ranking',(select jsonb_agg(r order by hits desc,label,category) from ranking r)
 ));
end $function$;
notify pgrst, 'reload schema';
