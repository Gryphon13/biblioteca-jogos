-- UG-057 · Sem alteração dos registros existentes.
CREATE OR REPLACE FUNCTION private.ug_extra_check_material()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare material jsonb; approved boolean;
begin
  -- O dono confirmou um envio anterior. Não é uma nova divulgação do Extra.
  if tg_table_name='ug_envios' and tg_op='UPDATE' then
    if old.state='uncertain' and new.state='sent' and old.post=new.post
       and old.revision=new.revision and old.due=new.due and not new.manual then return new; end if;
  end if;
  if tg_table_name='ug_divulgacao' then
    material:=new.content;
    if tg_op='UPDATE' and old.content ? 'extraId' and (old.content->>'extraId') is distinct from (material->>'extraId')
      then raise exception 'Mantenha a referência ao Grifo Extra'; end if;
    if not (material ? 'extraId') or new.status='archived' then return new; end if;
    if new.status='draft' and material->>'extraStale'='true' then return new; end if;
  else
    select content,status='approved' and revision=new.revision into material,approved
      from public.ug_divulgacao where id=new.post for share;
    if not (material ? 'extraId') then return new; end if;
    if approved is not true then raise exception 'Aprove a versão revisada do Grifo Extra'; end if;
  end if;
  if material->>'extraStale'='true' or not exists(
    select from public.ug_extra where id=(material->>'extraId')::uuid and published_at is not null
    and updated_at=(material->>'extraStamp')::timestamptz for share
  ) then raise exception 'Revise o material com o Grifo Extra publicado'; end if;
  return new;
end $function$;
revoke all on function private.ug_extra_check_material() from public, anon, authenticated, service_role;

create or replace function public.ug_index_instagram(item text, rev integer, previous integer,
  permalink text, ids text[], photo text default null, attempt timestamptz default null)
returns integer language plpgsql security definer set search_path='' as $fn$
declare job public.ug_envios%rowtype; next_version integer;
  cover_only boolean:=ids is null; without_photo boolean:=coalesce(photo='',false);
begin
 if not coalesce(private.is_library_owner(auth.uid()),false) then raise exception 'Acesso restrito'; end if;
 select * into job from public.ug_envios where post=item and revision=rev for update;
 if not found or job.state not in ('sent','queued','running','sending')
    or not exists(select from public.ug_divulgacao d where d.id=item and d.status='approved'
       and d.revision=rev and d.approved_at is not null and coalesce(d.content->>'storyOnly','false')='false')
    or attempt is distinct from job.due
    or previous is distinct from coalesce((job.archive->>'version')::integer,0)
    then raise exception 'Registro alterado. Reabra a pauta.'; end if;
 if permalink is not null and (job.state<>'sent' or permalink !~ '^https://www[.]instagram[.]com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$')
    then raise exception 'Confira o endereço da publicação.'; end if;
 if permalink is not null then
   perform pg_advisory_xact_lock(hashtext(split_part(permalink,'/',5)));
   if exists(select from public.ug_envios where post<>item and state='sent'
             and split_part(link,'/',5)=split_part(permalink,'/',5))
     then raise exception 'Este post já está no histórico.' using errcode='23505'; end if;
 end if;
 -- A retirada de uma obra oculta o vínculo público. Permitir preservá-lo, nunca criá-lo oculto.
 -- Sem lista, alterar só a imagem e preservar até uma escolha explícita de zero obras.
 if cover_only then
   if job.state<>'sent' or permalink is not null or photo is null then raise exception 'Confira a miniatura.'; end if;
   select array(select jsonb_array_elements_text(job.archive->'works')) into ids;
 end if;
 if without_photo then
   if not cover_only or job.archive->>'thumb' is not null then raise exception 'A publicação já tem miniatura.'; end if;
   photo:=null;
 end if;
 if cardinality(ids)>60 or coalesce(array_ndims(ids),1)<>1
    or cardinality(ids)<>(select count(distinct id) from unnest(ids) t(id))
    or exists(select from unnest(ids) t(id) where not exists(select from public.ug_linkable w where w.id=t.id)
       and not coalesce(job.archive->'works' ? t.id,false)
       and not exists(select from public.ug_divulgacao d where d.id=item and d.content->>'workId'=t.id
         and (previous=0 or job.archive->'works' is null or job.archive->>'reviewWorks'='true')))
    then raise exception 'Há uma ficha indisponível entre as novas escolhas. Reabra a pauta e confira os vínculos.'; end if;
 -- Corrigir referências continua permitido se a foto de origem já não for pública.
 if photo is not null and exists(
   select from public.ug_divulgacao d where d.id=item and (
     (d.content ? 'extraId' and not exists(
       select from public.ug_extra x where x.id::text=d.content->>'extraId' and x.published_at is not null
         and x.updated_at=(d.content->>'extraStamp')::timestamptz and d.content->>'extraStale' is distinct from 'true'
     )) or exists(
       select from jsonb_array_elements(d.content->'items') with ordinality p(card,n)
       where (p.n=1 or d.content->>'montage'='true' or d.content ? 'rankingVersion')
         and p.card->>'scene' like 'cp:%' and not exists(
           select from public.cp_articles a where a.id=split_part(p.card->>'scene',':',2) and a.status='published')
     )
   )
 ) then raise exception 'A imagem original mudou ou saiu do ar. Mantenha a miniatura anterior.'; end if;
 if photo is not null and (length(photo)>110000 or photo !~ '^/9j/[A-Za-z0-9+/]+=*$')
    then raise exception 'Confira a miniatura.'; end if;
 next_version:=previous+1;
 update public.ug_envios set link=coalesce(permalink,link),
   archive=jsonb_strip_nulls(jsonb_build_object(
     'version',next_version,
     'works',case when cover_only then archive->'works' else to_jsonb(ids) end,
     'reviewWorks',case when cover_only and (previous=0 or archive->>'reviewWorks'='true') then true end,
     'noThumb',case when without_photo or (photo is null and archive->>'noThumb'='true') then true end,
     'thumb',coalesce(photo,archive->>'thumb')))
 where post=item;
 return next_version;
end $fn$;
revoke all on function public.ug_index_instagram(text,integer,integer,text,text[],text,timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.ug_index_instagram(text,integer,integer,text,text[],text,timestamptz) to authenticated;

create or replace function public.ug_resolver_envio(item text, rev integer, attempt timestamptz,
  published boolean, permalink text default null)
returns text language plpgsql security definer set search_path='' as $fn$
declare job public.ug_envios%rowtype;
begin
 if not coalesce(private.is_library_owner(auth.uid()),false) then raise exception 'Acesso restrito'; end if;
 select * into job from public.ug_envios where post=item for update;
 if not found or job.state<>'uncertain' or job.manual or job.revision is distinct from rev
    or job.due is distinct from attempt or published is null or not exists(
      select from public.ug_divulgacao d where d.id=item and d.revision=rev and d.status='approved'
      and d.approved_at is not null and coalesce(d.content->>'storyOnly','false')='false')
    then raise exception 'Registro alterado. Reabra a pauta.'; end if;
 if cardinality(job.files)<>0 then raise exception 'A limpeza das artes ficou pendente. Confira o histórico.'; end if;
 if published then
   if permalink is null or permalink !~ '^https://www[.]instagram[.]com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$'
     then raise exception 'Cole o link do post.'; end if;
   perform pg_advisory_xact_lock(hashtext(split_part(permalink,'/',5)));
   if exists(select from public.ug_envios where post<>item and state='sent'
             and split_part(link,'/',5)=split_part(permalink,'/',5))
     then raise exception 'Este post já está no histórico.' using errcode='23505'; end if;
   update public.ug_envios set state='sent',link=permalink,updated=job.due,
     result='Publicação conferida por você no Instagram.' where post=item;
   return 'sent';
 end if;
 if job.updated>now()-interval '10 minutes' then raise exception 'Aguarde dez minutos e confira o Instagram de novo.'; end if;
 update public.ug_envios set state='canceled',link=null,updated=now(),
   result='Você conferiu que o post não foi publicado.' where post=item;
 -- O Extra pode ter mudado enquanto a confirmação estava pendente.
 update public.ug_divulgacao d set content=content||'{"extraStale":true}'::jsonb,status='draft'
   where d.id=item and d.content ? 'extraId' and not exists(
     select from public.ug_extra x where x.id::text=d.content->>'extraId' and x.published_at is not null
       and x.updated_at=(d.content->>'extraStamp')::timestamptz);
 return 'canceled';
end $fn$;
revoke all on function public.ug_resolver_envio(text,integer,timestamptz,boolean,text) from public, anon, authenticated, service_role;
grant execute on function public.ug_resolver_envio(text,integer,timestamptz,boolean,text) to authenticated;
