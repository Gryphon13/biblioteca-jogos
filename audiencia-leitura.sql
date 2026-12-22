-- Preserva a validação de origem, a exclusão do proprietário e o acesso privado ao relatório.
alter table private.ug_detail drop constraint ug_detail_metric_check,
  add constraint ug_detail_metric_check CHECK ((metric = ANY (ARRAY['hour'::text, 'placement'::text, 'article'::text, 'game'::text, 'album'::text, 'book'::text, 'board'::text, 'indie'::text, 'language'::text, 'reading'::text, 'receive'::text])));

CREATE OR REPLACE FUNCTION private.ug_open(kind_key text, item_key text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  m text;
begin
  if coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or (auth.uid() is not null and private.is_library_owner(auth.uid()))
     or item_key is null or length(item_key) not between 1 and 100 then return; end if;
  case kind_key
    when 'receive' then
      if item_key in ('inicio','sobre','contraponto','ensaio') then m:='receive'; end if;
    when 'reading' then
      select 'reading' into m from public.cp_articles where id=item_key and status='published';
    when 'article' then
      select 'article' into m from public.cp_articles where id=item_key and status='published';
    when 'game' then
      if item_key ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
        select 'game' into m from public.game_cards where id=item_key::uuid and data->>'title' is not null;
      end if;
    when 'work' then
      select case when kind='LP' then 'album' when kind in ('Livro','Mangá','HQ') then 'book'
        when kind in ('Board game','RPG de mesa') then 'board' end into m
      from public.works where id=item_key and published;
    when 'indie' then
      if item_key in ('ficha','steam','site','trailer') then m:='indie'; end if;
    else return;
  end case;
  if m is null then return; end if;
  insert into private.ug_detail(day,metric,bucket,hits)
  values ((now() at time zone 'America/Sao_Paulo')::date,m,item_key,1)
  on conflict(day,metric,bucket) do update set hits=private.ug_detail.hits+1;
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
        when 'reading' then a.content->>'title'
        when 'article' then a.content->>'title'
        when 'game' then g.data->>'title'
        when 'book' then w.title
        when 'album' then concat_ws(' · ',w.title,w.creator)
        when 'board' then w.title
        else t.bucket end as label,t.hits
      from totals t
      left join public.cp_articles a on t.metric in ('article','reading') and a.id=t.bucket and a.status='published'
      left join public.game_cards g on g.id=case when t.metric='game' then t.bucket::uuid end
      left join public.works w on t.metric in ('album','book','board') and w.id=t.bucket and w.published
    ), ranked as (
      select metric,label,sum(hits) hits from named where nullif(label,'') is not null group by 1,2
    ) select jsonb_agg(r order by hits desc,label) from ranked r)
  );
end $function$;
