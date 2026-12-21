-- No Grifo. A tabela de gestão nunca é consultada pelo visitante.
create table public.ug_links (
 slug text primary key check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 1 and 60 and slug not in ('404','index','ir','admin','health','assets','www','api','login','painel','divulgacao')),
 title text not null check(length(trim(title)) between 1 and 155),
 target text not null check(length(target)<=250 and target ~ '^#(inicio|analises|games|games-biblioteca|biblioteca|colecoes|livros|mesa|indica|escolhas|comunidade|contato|sobre|lancamentos|ofertas(/(psn|xbox|steam|nintendo|humble))?|contraponto(/(ensaios|trilhas|autor|ler/[A-Za-z0-9_-]+))?|obra/[^[:cntrl:]#?]+)$'),
 kind text not null default 'permanent' check(kind in ('permanent','campaign')),
 active boolean not null default true,
 expires timestamptz,
 created timestamptz not null default now(),
 updated timestamptz not null default now(),
 origin text unique,
 custom boolean not null default false,
 check(kind='campaign' or expires is null)
);
create table public.ug_link_hits (
 slug text references public.ug_links on update cascade,
 day date default (now() at time zone 'America/Sao_Paulo')::date,
 source text not null,
 hits bigint not null default 1,
 primary key(slug,day,source)
);
create table public.ug_link_service (
 id boolean primary key default true check(id),ready boolean not null default false,
 checked timestamptz, started timestamptz not null default now(), first_ok timestamptz
);
insert into public.ug_link_service default values;
alter table public.ug_links enable row level security;
alter table public.ug_link_hits enable row level security;
alter table public.ug_link_service enable row level security;
revoke all on public.ug_links, public.ug_link_hits, public.ug_link_service from public,anon,authenticated;
grant select on public.ug_links,public.ug_link_hits,public.ug_link_service to authenticated,service_role;
grant insert(slug,title,target,kind,active,expires),update(title,target,kind,active,expires) on public.ug_links to authenticated;
grant update(ready,checked,first_ok) on public.ug_link_service to service_role;
create policy ng_admin on public.ug_links for all to authenticated using((select private.is_library_owner(auth.uid()))) with check((select private.is_library_owner(auth.uid())));
create policy ng_stats on public.ug_link_hits for select to authenticated using((select private.is_library_owner(auth.uid())));
create policy ng_service on public.ug_link_service for select to authenticated using((select private.is_library_owner(auth.uid())));

-- Somente destinos internos que continuam públicos. Nunca seguir URLs fornecidas por visitantes.
create function private.ng_valid(dest text) returns boolean language sql stable security invoker set search_path='' as $$
 select case when dest like '#contraponto/ler/%' then exists(select from public.cp_articles where id=substr(dest,18) and status='published')
 when dest like '#obra/%' then exists(select from public.ug_linkable where id=substr(dest,7))
 else true end
$$;
create function private.ng_prepare() returns trigger language plpgsql set search_path='' as $$
begin
 if not private.ng_valid(new.target) then raise exception 'Destino indisponível'; end if;
 if tg_op='UPDATE' then
   new.updated=clock_timestamp();
   if pg_trigger_depth()=1 then new.custom=true; end if;
 end if;
 return new;
end $$;
create trigger ng_prepare before insert or update on public.ug_links for each row execute function private.ng_prepare();

create function private.ng_go(code text,via text,measure boolean) returns text language plpgsql security definer set search_path='' as $$
declare dest text; h jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
begin
 if length(code)>60 then return null; end if;
 select l.target into dest from public.ug_links l where l.slug=code and l.active and (l.expires is null or l.expires>now());
 if dest is null or not private.ng_valid(dest) then return null; end if;
 if measure and h->>'origin' in ('https://nogrifo.com.br','https://www.nogrifo.com.br','https://www.universogryphon.com.br')
   and coalesce(h->>'user-agent','') !~* 'bot|spider|preview|crawler|headless|facebookexternalhit'
   and h->>'dnt' is distinct from '1' and h->>'sec-gpc' is distinct from '1'
   and (auth.uid() is null or private.is_library_owner(auth.uid()) is not true) then
   insert into public.ug_link_hits(slug,source) values(code,case when via in ('instagram','whatsapp','facebook','youtube','substack','google','qr','outros') then via else 'direto' end)
    on conflict(slug,day,source) do update set hits=public.ug_link_hits.hits+1;
 end if;
 return dest;
end $$;
create function public.ng_go(code text,via text default 'direto',measure boolean default false) returns text language sql security invoker set search_path='' as $$select private.ng_go(code,via,measure)$$;
revoke all on function private.ng_go(text,text,boolean),public.ng_go(text,text,boolean) from public;
grant execute on function private.ng_go(text,text,boolean),public.ng_go(text,text,boolean) to anon,authenticated,service_role;

create function public.ng_catalog() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('service',(select to_jsonb(s) from public.ug_link_service s),
 'links',coalesce((select jsonb_agg(to_jsonb(l)||jsonb_build_object('valid',private.ng_valid(l.target),'stats',coalesce(t.data,'[]')) order by l.created desc,l.slug)
 from public.ug_links l left join (select slug,jsonb_agg(jsonb_build_array(day,source,hits) order by day desc) data from public.ug_link_hits group by slug) t using(slug)),'[]'))
$$;
revoke all on function public.ng_catalog(),private.ng_valid(text) from public,anon;
grant execute on function public.ng_catalog(),private.ng_valid(text) to authenticated,service_role;

insert into public.ug_links(slug,title,target) values
 ('inicio','Universo Gryphon','#inicio'),('grifo','Grifo nosso · Capa','#inicio'),('arquivo','Grifo nosso · Arquivo','#escolhas'),
 ('noticias','Últimas notícias','#inicio'),('ofertas','Ofertas','#ofertas'),('garimpo','Garimpo do Gryphon','#ofertas'),
 ('psn','PS Store','#ofertas/psn'),('xbox','Xbox','#ofertas/xbox'),('steam','Steam','#ofertas/steam'),('nintendo','Nintendo','#ofertas/nintendo'),('humble','Humble','#ofertas/humble'),
 ('videos','Vídeos','#analises'),('agenda','Lançamentos','#lancamentos'),('nodawn','No Dawn','#games'),
 ('jogos','Biblioteca de jogos','#games-biblioteca'),('livros','Leituras','#livros'),('mesa','Board games','#mesa'),('lps','LPs','#colecoes'),
 ('indica','Na mira do Grifo','#indica'),('contraponto','Contraponto','#contraponto'),('contato','Fale com o Gryphon','#contato'),
 ('tool','Lateralus · Tool','#obra/lp-10315855');

insert into public.ug_links(slug,title,target,origin)
select alias,left(content->>'title',155),'#contraponto/ler/'||id,'cp:'||id from public.cp_articles
join (values ('DVHx5ylkfoj','stalker'),('DVPHwQjkZbd','kafka'),('DVUuym2EXQj','revolucao'),('DVckvBWEZKY','zona'),('DVrrX3CEXVT','sagan'),('DVuLa1KEfRJ','huxley'),('DVxB51VkdM4','sonho'),('DV0shb-ESTM','metamorfose'),('DV2PPPsETtk','ia'),('DWK0g8dkXK4','miseraveis'),('DWNQ0nfkd_9','socrates'),('DWfKCcRkd3d','narciso'),('DXKhICdERoQ','sisifo')) a(key,alias) on a.key=id where status='published';

-- Só o conteúdo já público pode ser destino. Rascunhos da Central nunca saem do painel.
create function private.ng_generate(src text,heading text,dest text,deadline text) returns void language plpgsql set search_path='' as $$
declare code text; due timestamptz; n integer:=0; base text;
begin
 if dest is null or not private.ng_valid(dest) then return; end if;
 if deadline is not null and deadline<>'' then
   begin due:=deadline::timestamptz; exception when others then due:=null; end;
 end if;
 base:=case when src like 'cp:%' then 'ler' else 'post' end||'-'||left(md5(src),8);
 code:=base;
 loop
   begin
    insert into public.ug_links(slug,title,target,kind,origin,expires)
    values(code,left(coalesce(nullif(trim(heading),''),'Universo Gryphon'),155),dest,
      case when src like 'cp:%' then 'permanent' else 'campaign' end,src,due)
    on conflict(origin) do update set title=excluded.title,target=excluded.target,expires=excluded.expires
      where not public.ug_links.custom;
    exit;
   exception when unique_violation then
     n:=n+1; if n>8 then return; end if; code:=base||'-'||n;
   end;
 end loop;
end $$;
create or replace function private.ng_auto() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='cp_articles' then
   if new.status='published' then perform private.ng_generate('cp:'||new.id,new.content->>'title','#contraponto/ler/'||new.id,null); end if;
 elsif new.status<>'archived' then
   perform private.ng_generate('post:'||new.id,new.content->>'headline',
   case when new.content->>'workId' is not null and private.ng_valid('#obra/'||(new.content->>'workId')) then '#obra/'||(new.content->>'workId') else new.content->>'section' end,
   new.content->>'until');
 end if;
 return new;
exception when check_violation or raise_exception then
 -- Uma sugestão antiga com rota incompatível não deve impedir a gravação da pauta.
 return new;
end $$;
revoke all on function private.ng_prepare(),private.ng_auto(),private.ng_generate(text,text,text,text) from public,anon,authenticated;
create trigger ng_studio after insert or update of content,status on public.ug_divulgacao for each row execute function private.ng_auto();
create trigger ng_article after insert or update of status,content on public.cp_articles for each row execute function private.ng_auto();
do $$ declare p record; begin
 for p in select * from public.ug_divulgacao where status<>'archived' loop
  perform private.ng_generate('post:'||p.id,p.content->>'headline',p.content->>'section',p.content->>'until');
 end loop;
end $$;
