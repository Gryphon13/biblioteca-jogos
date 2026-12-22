-- A ficha guarda o comentário público e o intervalo em unidades UTF-16 usado pelo textarea.
alter table public.works add column personal_mark jsonb
  check (personal_mark is null or (
    personal_mark::text ~ '^\[[0-9]{1,3}, [0-9]{1,3}\]$'
    and (personal_mark->>0)::int < (personal_mark->>1)::int
    and (personal_mark->>1)::int <= 400
  ));

-- Comentários de conjuntos não substituem os de cada edição ou versão.
alter table public.ug_mira add column extras jsonb not null default '{}' check(jsonb_typeof(extras)='object');
grant update(extras) on public.ug_mira to authenticated;

-- A seleção e as alterações de comentário feitas pela Mira entram juntas.
create function public.ug_mira_notes(previous jsonb, selection jsonb, excluded text[], notes jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare
  change jsonb;
begin
  if not coalesce(private.is_library_owner(auth.uid()),false) then
    raise exception 'Acesso restrito';
  end if;
  update public.ug_mira set escolhas=selection,dismissed=excluded
    where id=1 and escolhas=previous;
  if not found then raise exception 'Seleção alterada'; end if;
  for change in select value from jsonb_array_elements(notes) loop
    if not selection @> jsonb_build_array(jsonb_build_object('id',change->>'id')) then
      raise exception 'A ficha não está na seleção';
    end if;
    if change->>'id' like 'series:%' or change->>'id' like 'game:%' then
      update public.ug_mira set extras=jsonb_set(extras,array[change->>'id'],change->'value')
        where id=1 and extras->(change->>'id') is not distinct from (change->'original');
    else
      update public.works set personal_note=change->>'phrase',personal_mark=change->'mark',
        rating=case when change ? 'rating' then (change->>'rating')::smallint else rating end
      where id=change->>'id' and published and personal_note=change->>'before'
        and personal_mark is not distinct from (change->'oldmark')
        and (not (change ? 'rating') or rating is not distinct from (change->>'oldrating')::smallint);
    end if;
    if not found then raise exception 'Comentário alterado'; end if;
  end loop;
end $$;
revoke all on function public.ug_mira_notes(jsonb,jsonb,text[],jsonb) from public,anon;
grant execute on function public.ug_mira_notes(jsonb,jsonb,text[],jsonb) to authenticated;
