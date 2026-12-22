-- Apply once after audiencia.sql. Preserve the daily counters and the original API.
create table private.ug_detail (
  day date not null,
  metric text not null check (metric in ('hour','placement','article','game','album','book','board','indie')),
  bucket text not null check (length(bucket) between 1 and 100),
  hits bigint not null check(hits>0),
  primary key(day,metric,bucket)
);
alter table private.ug_detail enable row level security;
revoke all on private.ug_detail from public,anon,authenticated;

create or replace function private.ug_count(section_key text, first_source text)
returns void language plpgsql security definer set search_path='' as $$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  country text:=upper(hdr->>'cf-ipcountry');
  placement text:=case when first_source in ('ig-bio','ig-pessoal','ig-profissional','ig-gryphon') then first_source end;
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if placement is not null then first_source:='instagram'; end if;
  if (hdr->>'origin') is distinct from 'https://gryphon13.github.io'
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
      ('placement',placement)
    ) as v(m,k) where k is not null order by m
    on conflict(day,metric,bucket) do update set hits=private.ug_detail.hits+1;
  end if;
end $$;
-- Resolve only public catalog IDs. Never store arbitrary client text.
create function private.ug_open(kind_key text, item_key text)
returns void language plpgsql security definer set search_path='' as $$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  m text;
begin
  if (hdr->>'origin') is distinct from 'https://gryphon13.github.io'
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or (auth.uid() is not null and private.is_library_owner(auth.uid()))
     or item_key is null or length(item_key) not between 1 and 100 then return; end if;
  case kind_key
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
end $$;
create function public.ug_open(kind_key text,item_key text) returns void
language sql security invoker set search_path='' as $$ select private.ug_open(kind_key,item_key) $$;

create function private.ug_dashboard(days int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
  first_day date:=today-days+1;
begin
  if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
    raise exception 'Somente para a curadoria' using errcode='42501';
  end if;
  if days is null or days not in (1,7,30,90) then raise exception 'Período inválido'; end if;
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
end $$;
create function public.ug_dashboard(days int) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.ug_dashboard(days) $$;
revoke all on function private.ug_open(text,text),public.ug_open(text,text),private.ug_dashboard(int),public.ug_dashboard(int) from public,anon,authenticated;
grant execute on function private.ug_open(text,text),public.ug_open(text,text) to anon,authenticated;
grant execute on function private.ug_dashboard(int),public.ug_dashboard(int) to authenticated;
