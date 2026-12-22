-- Contadores diários. Nenhuma URL, identificação de sessão ou de visitante.
create table private.ug_substack_daily (
  day date not null,
  essay text not null,
  placement text not null check (placement in ('ensaio','inicio','sobre','contraponto')),
  source text not null check (source in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app')),
  post bigint not null default 0,
  subscribe bigint not null default 0,
  readings bigint not null default 0,
  paired bigint not null default 0,
  primary key(day,essay,placement,source)
);
alter table private.ug_substack_daily enable row level security;
revoke all on private.ug_substack_daily from public, anon, authenticated;

create function private.ug_substack(kind_key text,item_key text,placement_key text,first_source text,paired_read boolean)
returns void language plpgsql security definer set search_path='' as $$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  target text;
begin
  if coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or (auth.uid() is not null and private.is_library_owner(auth.uid()))
     or coalesce(kind_key,'') not in ('post','receive','reading')
     or coalesce(first_source,'') not in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app')
     or paired_read is null then return; end if;
  if placement_key='ensaio' then
    select content->>'substack_url' into target from public.cp_articles where id=item_key and status='published';
    if not found or (kind_key='post' and coalesce(target,'') !~* '^https://fabiosouzagyp[.]substack[.]com/p/[a-z0-9_-]+/?([?#].*)?$') then return; end if;
  elsif coalesce(placement_key,'') not in ('inicio','sobre','contraponto') or kind_key<>'receive'
    or item_key is distinct from '' or paired_read then return;
  end if;
  -- O painel anterior continua contabilizando cada ação uma única vez.
  if kind_key='reading' then perform private.ug_open('reading',item_key);
  elsif kind_key='receive' then perform private.ug_open('receive',placement_key); end if;
  insert into private.ug_substack_daily as d(day,essay,placement,source,post,subscribe,readings,paired)
    values((now() at time zone 'America/Sao_Paulo')::date,item_key,placement_key,first_source,
      (kind_key='post')::int,(kind_key='receive')::int,(kind_key='reading')::int,paired_read::int)
    on conflict(day,essay,placement,source) do update set post=d.post+excluded.post,
      subscribe=d.subscribe+excluded.subscribe,readings=d.readings+excluded.readings,paired=d.paired+excluded.paired;
end $$;

create function public.ug_substack(kind_key text,item_key text,placement_key text,first_source text,paired_read boolean)
returns void language sql security invoker set search_path='' as $$
  select private.ug_substack(kind_key,item_key,placement_key,first_source,paired_read)
$$;
revoke all on function private.ug_substack(text,text,text,text,boolean),public.ug_substack(text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function private.ug_substack(text,text,text,text,boolean),public.ug_substack(text,text,text,text,boolean) to anon,authenticated;

create function private.ug_substack_report(days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
    raise exception 'Somente para a curadoria' using errcode='42501';
  end if;
  if days is null or days not in (1,7,21,30,90) then raise exception 'Período inválido'; end if;
  return (with activity as (
    select * from private.ug_substack_daily where day between today-days+1 and today
  ), detail as (
    select bucket,sum(hits) filter(where metric='article') as views,sum(hits) filter(where metric='reading') as readings
    from private.ug_detail where day between today-days+1 and today and metric in ('article','reading') group by bucket
  ), essays as (
    select a.id,a.content->>'title' as title,coalesce(d.views,0) as views,coalesce(d.readings,0) as readings
    from public.cp_articles a left join detail d on d.bucket=a.id where a.status='published'
  ), counts as (
    select essay,placement,source,sum(post) as post,sum(subscribe) as subscribe,sum(readings) as measured,sum(paired) as paired
    from activity group by essay,placement,source
  )
  select jsonb_build_object('since',(select min(day) from private.ug_substack_daily),
    'essays',(select jsonb_agg(e order by views desc,title) from essays e),
    'counts',(select jsonb_agg(c) from counts c)));
end $$;
create function public.ug_substack_report(days integer) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.ug_substack_report(days) $$;
revoke all on function private.ug_substack_report(integer),public.ug_substack_report(integer) from public,anon,authenticated;
grant execute on function private.ug_substack_report(integer),public.ug_substack_report(integer) to authenticated;
