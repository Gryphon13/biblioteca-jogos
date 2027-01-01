drop function if exists public.ug_index_instagram(text,integer,integer,text,text[],text,timestamptz);
-- Repor as quatro funções da ug174 sem alterar dados.
CREATE OR REPLACE FUNCTION public.ug_agendar(p text, v integer, d timestamp with time zone, f text[])
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item public.ug_divulgacao%rowtype;
begin
 select * into item from public.ug_divulgacao where id=p and status='approved' and approved_at is not null and revision=v for update;
 if not found or f is null or cardinality(f) not between 1 and 20 then return false; end if;
 insert into public.ug_envios(post,revision,due,files,state) values(p,v,d,f,'queued')
 on conflict(post) do update set revision=v,due=d,files=f,state='queued',result=null,updated=now(),container=null
 where ug_envios.state in ('failed','canceled');
 return found;
end $function$;
revoke all on function public.ug_agendar(p text, v integer, d timestamp with time zone, f text[]) from public, anon, authenticated, service_role;
grant execute on function public.ug_agendar(p text, v integer, d timestamp with time zone, f text[]) to service_role;

CREATE OR REPLACE FUNCTION public.ug_publicado_no_app(p text, v integer, permalink text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item public.ug_divulgacao%rowtype;
begin
 if permalink is not null and permalink !~ '^https://www\.instagram\.com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$' then return null;end if;
 select * into item from public.ug_divulgacao where id=p and revision=v and status in ('draft','approved') for update;
 if not found or exists (select from public.ug_envios where post=p and state not in ('failed','canceled')) then return null;end if;
 -- O registro manual é uma declaração de fato, não uma aprovação do Grifo antigo.
 if item.status='draft' and not (item.content ? 'grifoId') then
  update public.ug_divulgacao set status='approved' where id=p returning * into item;
 end if;
 insert into public.ug_envios(post,revision,state,due,updated,result,link,manual)
 values(p,item.revision,'sent',now(),now(),'Publicação manual confirmada por você.',permalink,true)
 on conflict(post) do update set manual=true,state='sent',revision=excluded.revision,due=now(),updated=now(),result=excluded.result,link=excluded.link,files='{}',container=null,media_id=null
 where ug_envios.state in ('failed','canceled');
 if not found then raise exception 'Já existe um envio';end if;
 return item.revision;
end $function$;
revoke all on function public.ug_publicado_no_app(p text, v integer, permalink text) from public, anon, authenticated, service_role;
grant execute on function public.ug_publicado_no_app(p text, v integer, permalink text) to service_role;

create or replace function public.ug_instagram_archive(covers text[] default null)
returns table(url text, title text, subtitle text, series text, published date, related jsonb, thumb text)
language sql stable security definer set search_path='' as $fn$
 with eligible as materialized (
   select distinct on (e.link) e.link, e.updated,
     d.content->>'headline' as headline, d.content->>'subtitle' as subtitle,
     case when d.content ? 'rankingVersion' then 'Rankings' else coalesce(nullif(d.content->>'kind',''),'Especiais') end as kind,
     coalesce(e.archive->'works',jsonb_build_array(d.content->>'workId')) as ids,
     case when covers is not null then e.archive->>'thumb' end as photo
   from public.ug_envios e join public.ug_divulgacao d on d.id=e.post and d.revision=e.revision
   where e.state='sent' and d.status='approved' and d.approved_at is not null
     and coalesce(d.content->>'storyOnly','false')='false'
     and e.link ~ '^https://www[.]instagram[.]com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$'
     and (covers is null or e.link=any(covers[1:24]))
   order by e.link,e.updated desc,e.post
 ), links as (
   select a.link,jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'creator',w.creator) order by k.pos) as entries
   from eligible a cross join lateral jsonb_array_elements_text(a.ids) with ordinality k(id,pos)
   join public.ug_linkable w on w.id=k.id where covers is null group by a.link
 )
 select a.link,a.headline,a.subtitle,a.kind,(a.updated at time zone 'America/Sao_Paulo')::date,
        coalesce(l.entries,'[]'::jsonb),a.photo
 from eligible a left join links l on l.link=a.link order by a.updated desc,a.link
$fn$;
revoke all on function public.ug_instagram_archive(text[]) from public, anon, authenticated, service_role;
grant execute on function public.ug_instagram_archive(text[]) to anon, authenticated;

create or replace function public.ug_index_instagram(item text, rev integer, previous integer,
  permalink text, ids text[], photo text default null)
returns integer language plpgsql security definer set search_path='' as $fn$
declare job public.ug_envios%rowtype; next_version integer;
begin
 if not coalesce(private.is_library_owner(auth.uid()),false) then raise exception 'Acesso restrito'; end if;
 select * into job from public.ug_envios where post=item and revision=rev for update;
 if not found or job.state not in ('sent','queued','running','sending')
    or not exists(select from public.ug_divulgacao d where d.id=item and d.status='approved'
       and d.revision=rev and d.approved_at is not null and coalesce(d.content->>'storyOnly','false')='false')
    or previous is distinct from coalesce((job.archive->>'version')::integer,0)
    then raise exception 'Registro alterado. Reabra a pauta.'; end if;
 if permalink is not null and (job.state<>'sent' or permalink !~ '^https://www[.]instagram[.]com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$')
    then raise exception 'Confira o endereço da publicação.'; end if;
 if permalink is not null then
   perform pg_advisory_xact_lock(hashtext(permalink));
   if exists(select from public.ug_envios where post<>item and link=permalink and state='sent')
     then raise exception 'Este post já está no histórico.'; end if;
 end if;
 if ids is null or cardinality(ids)>60 or cardinality(ids)<>(select count(distinct id) from public.ug_linkable where id=any(ids))
    then raise exception 'Confira as obras selecionadas.'; end if;
 if photo is not null and (length(photo)>110000 or photo !~ '^/9j/[A-Za-z0-9+/]+=*$')
    then raise exception 'Confira a miniatura.'; end if;
 next_version:=previous+1;
 update public.ug_envios set link=coalesce(permalink,link),
   archive=jsonb_strip_nulls(jsonb_build_object('version',next_version,'works',ids,'thumb',coalesce(photo,archive->>'thumb')))
 where post=item;
 return next_version;
end $fn$;
revoke all on function public.ug_index_instagram(text,integer,integer,text,text[],text) from public, anon, authenticated, service_role;
grant execute on function public.ug_index_instagram(text,integer,integer,text,text[],text) to authenticated;
