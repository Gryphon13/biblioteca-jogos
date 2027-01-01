-- Retorno à ug176. Não altera registros existentes.
create or replace function private.ug_grifo_review() returns trigger language plpgsql security definer set search_path='' as $$
declare c jsonb; approved boolean;
begin
 if tg_table_name='ug_divulgacao' then
   c:=new.content;
   if tg_op='UPDATE' and old.content ? 'grifoId' and old.content->>'grifoId' is distinct from c->>'grifoId' then raise exception 'Preserve o vínculo do grifo'; end if;
   if new.status<>'approved' then return new; end if;
 else
   select content,status='approved' and revision=new.revision into c,approved from public.ug_divulgacao where id=new.post for share;
   if tg_table_name='ug_envios' and c ? 'grifoId' then
     if new.manual and new.state='sent' and exists(
       select from public.ug_divulgacao p join public.ug_grifo_desk d on d.id=(p.content->>'grifoId')::uuid
       where p.id=new.post and p.revision=new.revision and p.status in ('draft','approved')
         and (d.revision=(c->>'grifoRevision')::int or exists(
           select from public.ug_grifo_history h where h.id=d.id and h.revision=(c->>'grifoRevision')::int))
       for share of p,d
     ) then return new; end if;
   end if;
 end if;
 if c ? 'grifoId' and (approved is false or not exists(
  select from public.ug_grifo_desk where id=(c->>'grifoId')::uuid and revision=(c->>'grifoRevision')::int for share
 )) then raise exception 'Revise a edição do Grifo nosso'; end if;
 return new;
end $$;
revoke all on function private.ug_grifo_review() from public,anon,authenticated;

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
