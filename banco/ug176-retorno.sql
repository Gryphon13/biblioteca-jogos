drop function if exists public.ug_resolver_envio(text,integer,timestamptz,boolean,text);
CREATE OR REPLACE FUNCTION private.ug_extra_check_material()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare material jsonb; approved boolean;
begin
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
 if ids is null or cardinality(ids)>60 or coalesce(array_ndims(ids),1)<>1
    or cardinality(ids)<>(select count(distinct id) from unnest(ids) t(id))
    or exists(select from unnest(ids) t(id) where not exists(select from public.ug_linkable w where w.id=t.id)
       and not (coalesce(job.archive->'works',(select jsonb_build_array(d.content->>'workId')
         from public.ug_divulgacao d where d.id=item)) ? t.id))
    then raise exception 'Há uma ficha indisponível entre as novas escolhas. Reabra a pauta e confira os vínculos.'; end if;
 -- Corrigir referências continua permitido se a foto de origem já não for pública.
 if photo is not null and exists(
   select from public.ug_divulgacao d where d.id=item and (
     (d.content ? 'extraId' and not exists(
       select from public.ug_extra x where x.id::text=d.content->>'extraId' and x.published_at is not null
         and x.updated_at=(d.content->>'extraStamp')::timestamptz and d.content->>'extraStale' is distinct from 'true'
     )) or (d.content#>>'{items,0,scene}' like 'cp:%' and not exists(
       select from public.cp_articles a where a.id=split_part(d.content#>>'{items,0,scene}',':',2) and a.status='published'
     ))
   )
 ) then raise exception 'A imagem original mudou ou saiu do ar. Mantenha a miniatura anterior.'; end if;
 if photo is not null and (length(photo)>110000 or photo !~ '^/9j/[A-Za-z0-9+/]+=*$')
    then raise exception 'Confira a miniatura.'; end if;
 next_version:=previous+1;
 update public.ug_envios set link=coalesce(permalink,link),
   archive=jsonb_strip_nulls(jsonb_build_object('version',next_version,'works',ids,'thumb',coalesce(photo,archive->>'thumb')))
 where post=item;
 return next_version;
end $fn$;
revoke all on function public.ug_index_instagram(text,integer,integer,text,text[],text,timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.ug_index_instagram(text,integer,integer,text,text[],text,timestamptz) to authenticated;
