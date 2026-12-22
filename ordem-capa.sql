alter table public.ug_mira add column if not exists dismissed text[] not null default '{}';
grant update(dismissed) on public.ug_mira to authenticated;
-- A ordem antiga vale até a primeira edição de cada lista.
alter table public.pinned_news
  add column if not exists display_order smallint check(display_order between 1 and 4),
  add column if not exists annotation jsonb;
alter table public.ug_editorial_links add column if not exists annotation jsonb;
grant update(annotation) on public.ug_editorial_links to authenticated;

-- Confere a versão vista no editor e troca as vagas numa única transação.
create or replace function public.ug_set_highlights(
  section text, expected jsonb, items jsonb, entry jsonb default null
) returns void language plpgsql security invoker set search_path='' as $$
declare
  actual jsonb;
  choice jsonb;
  pos integer:=0;
  target text;
  note jsonb;
begin
  if not coalesce(private.is_library_owner(auth.uid()),false) then raise exception 'Acesso restrito'; end if;
  perform pg_advisory_xact_lock(714023);
  if section='video' then
    select jsonb_agg(jsonb_build_object('id',url)||coalesce(annotation,'{}')
      order by featured_at desc nulls last,slot) into actual
      from public.ug_editorial_links where video and slot is not null;
  elsif section='news' then
    select jsonb_agg(jsonb_build_object('id',url)||coalesce(annotation,'{}')
      order by display_order nulls last,pinned_at desc,url) into actual from public.pinned_news;
  else raise exception 'Seção inválida'; end if;
  if coalesce(actual,'[]') is distinct from expected then raise exception 'Seleção alterada'; end if;
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)>4 or
    (select count(distinct value->>'id') from jsonb_array_elements(items))<>jsonb_array_length(items)
    then raise exception 'Seleção inválida'; end if;
  if entry is not null then
    if (entry->>'video')::boolean is distinct from (section='video') or
       not items @> jsonb_build_array(jsonb_build_object('id',entry->>'url'))
      then raise exception 'Ficha inválida'; end if;
    if section='video' or (entry->>'manual')::boolean then
      perform public.ug_save_editorial(entry,false);
    end if;
  end if;
  if section='video' then
    update public.ug_editorial_links set slot=null,featured_at=null,annotation=null where video and slot is not null;
  else
    -- Só a fixação é removida. O link manual continua em ug_editorial_links.
    delete from public.pinned_news where not items @> jsonb_build_array(jsonb_build_object('id',url));
  end if;
  for choice in select value from jsonb_array_elements(items) loop
    pos:=pos+1;
    target:=choice->>'id';
    note:=choice-'id';
    if jsonb_typeof(note)<>'object' or note-'phrase'-'mark'-'image'-'frame'-'headline'<>'{}'::jsonb
       or (note ? 'headline' and (jsonb_typeof(note->'headline')<>'string'
         or length(btrim(note->>'headline')) not between 1 and 500))
       or (note ? 'frame' and (note->'frame')::text !~ '^\[([0-9]{1,2}|100), ([0-9]{1,2}|100), (1[0-9]{2}|2[0-4][0-9]|250)\]$')
       or (note ? 'image' and (jsonb_typeof(note->'image')<>'string'
         or length(note->>'image')>4096 or note->>'image' !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$'))
       or (note ? 'phrase' and (jsonb_typeof(note->'phrase')<>'string' or length(note->>'phrase')>400))
       or (note ? 'mark' and (note->>'mark') !~ '^\[[0-9]{1,3}, [0-9]{1,3}\]$')
      then raise exception 'Frase inválida'; end if;
    if section='video' then
      update public.ug_editorial_links set slot=pos,annotation=note where video and url=target;
      if not found then raise exception 'Vídeo indisponível'; end if;
    else
      update public.pinned_news set display_order=pos,annotation=note where url=target;
      if not found then
        if target is distinct from entry->>'url' then raise exception 'Notícia indisponível'; end if;
        insert into public.pinned_news(url,title,source,image,summary,date,display_order,annotation)
          values(target,entry->>'title',entry->>'source',entry->>'image',entry->>'summary',
          coalesce((entry->>'date')::timestamptz,now()),pos,note);
      end if;
    end if;
  end loop;
end $$;
revoke all on function public.ug_set_highlights(text,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.ug_set_highlights(text,jsonb,jsonb,jsonb) to authenticated;
