alter table public.ug_envios add column if not exists archive jsonb;
grant select(archive) on table public.ug_envios to authenticated;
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
      ('inicio','analises','favoritos','lancamentos','ofertas','games','biblioteca','colecoes','livros','mesa','sobre','instagram','escolhas','indica','comunidade','contraponto','contato','extras','noticias','acervo-videos','carta','fontes','radar')
     or first_source not in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app','qr')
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
revoke all on function private.ug_count(section_key text, first_source text, lang_key text) from public, anon, authenticated, service_role;
grant execute on function private.ug_count(section_key text, first_source text, lang_key text) to anon;
grant execute on function private.ug_count(section_key text, first_source text, lang_key text) to authenticated;

-- UG-055. A lista nunca devolve o JSON editorial. As imagens são pedidas à parte.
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

-- A revisão editorial e os recibos não são regravados ao corrigir vínculos.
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
