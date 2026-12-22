-- Mantém o primeiro console para leitores antigos. O campo adicional aceita só consoles conhecidos.
alter table public.games add constraint games_extra_consoles check (
  not (data ? 'extraConsoles') or (
    jsonb_typeof(data->'extraConsoles')='array'
    and jsonb_array_length(data->'extraConsoles')<=5
    and (data->'extraConsoles') <@ '["PS5","PS4","PS3","PS Vita","Switch","Switch 2"]'::jsonb
  )
);
create or replace function private.game_card(g jsonb)
returns jsonb language sql immutable set search_path to '' as $$
  select case when nullif(g->>'deletedAt','') is not null then
    jsonb_build_object('id',g->>'id','deletedAt',g->>'deletedAt')
  else (select jsonb_object_agg(key,value) from jsonb_each(g) where key in
    ('id','title','platform','console','extraConsoles','format','status','rating','priority','completion',
     'expansions','disliked','returnLater','trophiesEarned','trophiesTotal','critic','audience',
     'cover','coverPositionX','coverPositionY','updatedAt')) end;
$$;
