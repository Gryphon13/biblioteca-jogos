-- Depois de audiencia-detalhes.sql. Mantém os filtros, as permissões e os contadores existentes.
do $migration$
declare
  fn regprocedure;
  before_sql text;
  old_guard text := $guard$(hdr->>'origin') is distinct from 'https://gryphon13.github.io'$guard$;
  new_guard text := $guard$coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')$guard$;
begin
  foreach fn in array array['private.ug_count(text,text)'::regprocedure,'private.ug_open(text,text)'::regprocedure] loop
    before_sql := pg_get_functiondef(fn);
    if position(new_guard in before_sql)>0 then continue; end if;
    if position(old_guard in before_sql)=0 then raise exception 'Confira a validação de origem em %',fn; end if;
    execute replace(before_sql,old_guard,new_guard);
  end loop;
end $migration$;

-- Compartilhamentos públicos. Executar após a Central de links.
create table private.ug_share_counts (
 day date not null,
 method text not null check(method in ('native','copy','whatsapp','visit','owner','owner_wa')),
 category text not null check(category in ('page','work','article','pick','news','video','release','offer')),
 label text not null check(length(label) between 1 and 150),
 hits bigint not null default 1,
 primary key(day,method,category,label)
);
alter table private.ug_share_counts enable row level security;
revoke all on private.ug_share_counts from public,anon,authenticated;

create function private.ug_share(channel text,kind_key text,item_label text) returns void
language plpgsql security definer set search_path='' as $$
declare
 hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
begin
 if coalesce(hdr->>'origin','') not in ('https://www.universogryphon.com.br','https://universogryphon.com.br','https://gryphon13.github.io')
    or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
    or hdr->>'dnt'='1' or hdr->>'sec-gpc'='1'
    or (auth.uid() is not null and private.is_library_owner(auth.uid()))
    or coalesce(channel,'') not in ('native','copy','whatsapp','visit','owner','owner_wa')
    or (channel in ('visit','owner','owner_wa') and kind_key not in ('page','work','article','pick'))
    or coalesce(kind_key,'') not in ('page','work','article','pick','news','video','release','offer')
    or length(btrim(coalesce(item_label,''))) not between 1 and 150
    or item_label ~* '(@|://|www\.|[[:cntrl:]]|[<>]|[0-9]{11,})' then return; end if;
 insert into private.ug_share_counts(day,method,category,label)
 values ((now() at time zone 'America/Sao_Paulo')::date,channel,kind_key,btrim(item_label))
 on conflict(day,method,category,label) do update set hits=private.ug_share_counts.hits+1;
end $$;

create function public.ug_share(channel text,kind_key text,item_label text) returns void
language sql security invoker set search_path='' as $$select private.ug_share(channel,kind_key,item_label)$$;

create function private.ug_shares(days int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
   raise exception 'Somente para a curadoria' using errcode='42501';
 end if;
 if days is null or days not in (1,7,30,90) then raise exception 'Período inválido'; end if;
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
 ), landings as (
   select category,label,hits from counts where method='visit' order by hits desc,label,category limit 25
 )
 select jsonb_build_object(
  'methods',(select jsonb_object_agg(method,hits) from (select method,sum(hits) hits from actions group by method) m),
  'owner_visits',(select coalesce(sum(hits),0) from owner_totals),
  'owner_whatsapp',(select coalesce(sum(wa),0) from owner_totals),
  'owner_landings',(select jsonb_agg(o order by hits desc,label,category) from owner_top o),
  'whatsapp_landings',(select jsonb_agg(w order by hits desc,label,category) from wa_top w),
  'visits',(select coalesce(sum(hits),0) from counts where method='visit'),
  'landings',(select jsonb_agg(l order by hits desc,label,category) from landings l),
  'ranking',(select jsonb_agg(r order by hits desc,label,category) from ranking r)
 ));
end $$;
create function public.ug_shares(days int) returns jsonb
language sql stable security invoker set search_path='' as $$select private.ug_shares(days)$$;
revoke all on function private.ug_share(text,text,text),public.ug_share(text,text,text),private.ug_shares(int),public.ug_shares(int) from public,anon,authenticated;
grant execute on function private.ug_share(text,text,text),public.ug_share(text,text,text) to anon,authenticated;
grant execute on function private.ug_shares(int),public.ug_shares(int) to authenticated;

-- Compatibility with old clipboard entries. Always honor a real slug, including paused links.
do $repair$
declare
 definition text:=pg_get_functiondef('private.ng_go(text,text,boolean)'::regprocedure);
 prior text:='if length(code)>60 then return null; end if;';
begin
 if position(prior in definition)=0 then raise exception 'Conferir a função ng_go'; end if;
 execute replace(definition,prior,prior||$fix$
 if not exists(select 1 from public.ug_links where slug=code) then
   code:=case code when 'lpslps' then 'lps' when 'livrosleituras' then 'livros'
    when 'contrapontocontraponto' then 'contraponto' when 'nodawnnodawn' then 'nodawn'
    when 'videosvideos' then 'videos' when 'mesaboardgames' then 'mesa'
    when 'arquivogrifonosso' then 'arquivo' when 'indicanamiradogrifo' then 'indica'
    when 'jogosbibliotecadejogos' then 'jogos' when 'ofertasofertas' then 'ofertas'
    when 'agendaagendadelancamentos' then 'agenda' when 'noticiasultimasnoticias' then 'noticias'
    else code end;
 end if;
$fix$);
end $repair$;
