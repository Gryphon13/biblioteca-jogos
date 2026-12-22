-- Executar após audiencia-dominio.sql. Nomes disponíveis apenas para a curadoria.
create table private.ug_wa_groups (
  code text primary key default left(replace(gen_random_uuid()::text,'-',''),12)
    check(code ~ '^[0-9a-f]{12}$'),
  name text not null check(length(name) between 1 and 60 and name !~ '[[:cntrl:]]'),
  active boolean not null default true
);
create unique index ug_wa_name on private.ug_wa_groups (lower(name));
create table private.ug_wa_counts (
  day date not null,
  code text not null references private.ug_wa_groups(code),
  category text not null,
  label text not null,
  hits bigint not null default 1,
  primary key(day,code,category,label)
);
alter table private.ug_wa_groups enable row level security;
alter table private.ug_wa_counts enable row level security;
revoke all on private.ug_wa_groups,private.ug_wa_counts from public,anon,authenticated;

create function private.ug_wa_groups(action text,group_key text,group_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare clean text;
begin
 if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
   raise exception 'Somente para a curadoria' using errcode='42501';
 end if;
 if action in ('create','rename') then
   clean:=btrim(regexp_replace(coalesce(group_name,''),'[[:space:]]+',' ','g'));
   if length(clean) not between 1 and 60 then raise exception 'Nome inválido'; end if;
 end if;
 case action
   when 'list' then null;
   when 'create' then insert into private.ug_wa_groups(name) values(clean);
   when 'rename' then update private.ug_wa_groups set name=clean where code=group_key;
   when 'archive','restore' then update private.ug_wa_groups set active=(action='restore') where code=group_key;
   else raise exception 'Ação inválida';
 end case;
 if action<>'list' and not found then raise exception 'Grupo indisponível'; end if;
 return (select coalesce(jsonb_agg(g order by active desc,lower(name)),'[]') from private.ug_wa_groups g);
end $$;
create function public.ug_wa_groups(action text,group_key text default null,group_name text default null) returns jsonb
language sql security invoker set search_path='' as $$select private.ug_wa_groups(action,group_key,group_name)$$;
revoke all on function public.ug_wa_groups(text,text,text),private.ug_wa_groups(text,text,text) from public,anon,authenticated;
grant execute on function public.ug_wa_groups(text,text,text),private.ug_wa_groups(text,text,text) to authenticated;

create or replace function private.ug_share(channel text,kind_key text,item_label text) returns void
language plpgsql security definer set search_path='' as $$
declare
 group_id text;
 hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
begin
 if channel ~ '^owner_wa:[0-9a-f]{12}$' then
   group_id:=split_part(channel,':',2);
   channel:='owner_wa';
 end if;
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
 -- Archived codes still belong to their original campaigns. Unknown codes stay unassigned.
 if group_id is not null then
   insert into private.ug_wa_counts(day,code,category,label)
   select (now() at time zone 'America/Sao_Paulo')::date,code,kind_key,btrim(item_label)
   from private.ug_wa_groups where code=group_id
   on conflict(day,code,category,label) do update set hits=private.ug_wa_counts.hits+1;
 end if;
end $$;
create or replace function private.ug_shares(days int) returns jsonb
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
end $$;
