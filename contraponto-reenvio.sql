-- Só grava materiais privados. A versão pública serve exclusivamente de referência.
create or replace function public.cp_save_kit(
  article_id text, expected_revision integer, post_id text, materials jsonb,
  story_text text, previous_id text, previous_revision integer
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  latest public.ug_divulgacao%rowtype;
  section_path text := '#contraponto/ler/'||article_id;
  saved_revision integer;
begin
  if private.is_library_owner(auth.uid()) is not true then raise exception 'Acesso restrito'; end if;
  if (materials->>'section') is distinct from section_path
     or (materials->>'kind') is distinct from 'Contraponto'
     or post_id !~ '^cp-manual-[a-f0-9-]{36}$'
     or coalesce(jsonb_array_length(materials->'items'),0) not between 1 and 5
     then raise exception 'Material inválido'; end if;

  -- Serializa duas abas sem escrever em cp_articles ou cp_desk.
  perform 1 from public.cp_articles where id=article_id and status='published'
    and revision=expected_revision for update;
  if not found then raise exception 'Confira a versão pública'; end if;
  select * into latest from public.ug_divulgacao
    where id like 'cp-manual-%' and content->>'section'=section_path
      and content->>'kind'='Contraponto' and status in ('draft','approved')
    order by updated_at desc,id desc limit 1 for update;
  if latest.content=materials and exists(select 1 from public.ug_story_captions
      where post=latest.id and caption=story_text) then
    return jsonb_build_object('id',latest.id,'revision',latest.revision,'updated_at',latest.updated_at);
  end if;
  if latest.id is distinct from previous_id or latest.revision is distinct from previous_revision
    then raise exception 'As artes foram alteradas em outra janela'; end if;

  -- Uma edição não substitui uma versão já enviada, programada ou registrada.
  insert into public.ug_divulgacao(id,content) values(post_id,materials) returning revision into saved_revision;
  insert into public.ug_story_captions(post,caption) values(post_id,story_text);
  return jsonb_build_object('id',post_id,'revision',saved_revision,'updated_at',now());
end $$;
revoke all on function public.cp_save_kit(text,integer,text,jsonb,text,text,integer) from public,anon;
grant execute on function public.cp_save_kit(text,integer,text,jsonb,text,text,integer) to authenticated;
