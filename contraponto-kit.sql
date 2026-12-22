-- A confirmação usa a mesma aprovação da coluna. Só depois do commit
-- o navegador solicita os dois e-mails, sem agendar postagem na Meta.
create or replace function public.cp_publish_kit(
  article_id text, expected_revision integer, essay jsonb, post_id text,
  materials jsonb, story_text text
) returns integer language plpgsql security invoker set search_path='' as $$
declare
  rev integer;
  kit_revision integer;
begin
  if private.is_library_owner(auth.uid()) is not true then raise exception 'Acesso restrito'; end if;
  if (materials->>'section') is distinct from ('#contraponto/ler/'||article_id)
     or (materials->>'kind') is distinct from 'Contraponto'
     or post_id !~ '^cp-manual-[a-f0-9-]{36}$'
     or jsonb_array_length(materials->'items') not between 1 and 5
     then raise exception 'Material inválido'; end if;
  if expected_revision is null then
    insert into public.cp_articles(id,content,status) values(article_id,essay,'draft');
    select revision into strict rev from public.cp_desk where id=article_id;
  else
    update public.cp_desk set content=essay,status='draft'
      where id=article_id and revision=expected_revision and conflict is null and status in ('draft','review')
      returning revision into strict rev;
  end if;
  if public.cp_approve(jsonb_build_array(jsonb_build_object('id',article_id,'revision',rev))) is distinct from 1
    then raise exception 'Aprovação indisponível'; end if;
  insert into public.ug_divulgacao(id,content) values(post_id,materials) returning revision into kit_revision;
  insert into public.ug_story_captions(post,caption) values(post_id,story_text);
  return kit_revision;
end $$;
revoke all on function public.cp_publish_kit(text,integer,jsonb,text,jsonb,text) from public, anon;
grant execute on function public.cp_publish_kit(text,integer,jsonb,text,jsonb,text) to authenticated;
