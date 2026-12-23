-- Universo Gryphon. Executar depois da configuração original de supabase.sql.
-- A biblioteca editável permanece privada. Uma projeção separada alimenta o site.
create table public.game_cards (
  id uuid primary key, data jsonb not null, updated_at timestamptz not null
);
alter table public.game_cards enable row level security;
revoke all on public.game_cards from public,anon,authenticated;
grant select on public.game_cards to anon,authenticated;
create policy "Fichas públicas" on public.game_cards for select to anon,authenticated using (true);
create function private.game_card(g jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select case when nullif(g->>'deletedAt','') is not null then
    jsonb_build_object('id',g->>'id','deletedAt',g->>'deletedAt')
  else (select jsonb_object_agg(key,value) from jsonb_each(g) where key in
    ('id','title','platform','console','format','status','rating','priority','completion',
     'expansions','disliked','returnLater','trophiesEarned','trophiesTotal','critic','audience',
     'cover','coverPositionX','coverPositionY','updatedAt')) end;
$$;
create function private.publish_game() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    if private.is_library_owner(old.owner_id) then delete from public.game_cards where id=old.id; end if;
  elsif private.is_library_owner(new.owner_id) then
    insert into public.game_cards values(new.id,private.game_card(new.data),new.updated_at)
    on conflict(id) do update set data=excluded.data,updated_at=excluded.updated_at;
  end if;
  return null;
end $$;
revoke all on function private.publish_game() from public,anon,authenticated;
create trigger refresh_game_card after insert or update or delete on public.games
  for each row execute function private.publish_game();
insert into public.game_cards select id,private.game_card(data),updated_at from public.games
where private.is_library_owner(owner_id);
drop policy if exists "Leitura pública da biblioteca do dono" on public.games;
revoke select on public.games from anon;

create table public.works (
  id text primary key default gen_random_uuid()::text check (id ~ '^[a-zA-Z0-9-]{1,64}$'),
  kind text not null check(kind in ('LP','Livro','Board game','HQ','Mangá','Indie','Anime','Filme','Série','RPG de mesa','Música','Game')),
  title text not null check(length(trim(title)) between 1 and 240),
  creator text not null default '', cover text not null default '', link text not null default '',
  editions text[] not null default '{}', rating smallint check(rating between 1 and 5),
  genres text[] not null default '{}', reference_cover text not null default '',
  description text not null default '', published boolean not null default false,
  recommended boolean not null default false, watched boolean not null default false,
  watch_status text check (watch_status in ('Já assisti','Assistindo','Quero assistir','Interrompi')),
  personal_note text not null default '' check (length(personal_note)<=400),
  external_score numeric(4,2) check (external_score>0 and external_score<=10),
  score_url text check (score_url ~ '^https://(www[.]imdb[.]com/title/tt[0-9]+|myanimelist[.]net/anime/[0-9]+|www[.]crunchyroll[.]com/series/[a-zA-Z0-9]+)/?$'),
  score_date date,
  services text[] not null default '{}',
  watch_url text,
  services_date date,
  collected boolean not null default true
);
create unique index works_distinct on public.works(kind,lower(trim(title)),lower(trim(creator)));
create table public.picks (
  id uuid primary key default gen_random_uuid(), work_id text not null references public.works,
  quote text not null check(length(trim(quote)) between 1 and 350), picked_at timestamptz not null default now()
);
create index picks_work on public.picks(work_id);
create table public.pinned_news (
  url text primary key check(url like 'https://%'), title text not null, source text not null,
  image text, summary text, date timestamptz not null, pinned_at timestamptz not null default now()
);
do $setup$
declare t text;
begin
  foreach t in array array['works','picks','pinned_news'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select on public.%I to anon,authenticated',t);
    execute format('grant insert,update,delete on public.%I to authenticated',t);
    execute format('create policy curator on public.%I for all to authenticated
      using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())))',t);
  end loop;
end $setup$;
create policy published on public.works for select to anon,authenticated using (published);
create policy public_picks on public.picks for select to anon,authenticated
  using (exists(select 1 from public.works w where w.id=work_id and w.published));
create policy public_pins on public.pinned_news for select to anon,authenticated using (true);

-- A identidade da conta nunca faz parte da resposta pública.
create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references auth.users on delete cascade,
  entry text not null check(entry in ('review','suggestion')),
  target text not null check(length(trim(target)) between 1 and 300),
  title text not null check(length(trim(title)) between 1 and 240),
  kind text not null check(kind in ('LP','Livro','Board game','HQ','Mangá','Indie','Anime','Filme','Série','RPG de mesa','Música','Game')),
  alias text not null default 'Anônimo' check(length(trim(alias)) between 1 and 36 and position('@' in alias)=0),
  message text not null check(length(trim(message)) between 1 and 800),
  score smallint check(score between 1 and 5),
  link text not null default '' check(link='' or (length(link)<=800 and link ~ '^https://[^[:space:]]+$')),
  cover text not null default '',
  created_at timestamptz not null default now(), approved_at timestamptz,
  check((entry='review' and score is not null) or (entry='suggestion' and score is null and length(trim(message)) between 8 and 240))
);
create unique index one_review on public.contributions(author,target) where entry='review' and approved_at is not null;
create index contribution_author on public.contributions(author,created_at);
create index contribution_queue on public.contributions(approved_at desc);
create index contribution_target on public.contributions(target,entry);
alter table public.contributions enable row level security;
revoke all on public.contributions from public,anon,authenticated;
grant select(id,entry,target,title,kind,alias,message,score,link,cover,created_at,approved_at) on public.contributions to anon,authenticated;
grant insert(entry,target,title,kind,alias,message,score,link) on public.contributions to authenticated;
grant update(approved_at,cover,target), delete on public.contributions to authenticated;
create policy visible on public.contributions for select to anon,authenticated using
  (approved_at is not null or (select private.is_library_owner(auth.uid())));
create policy contribute on public.contributions for insert to authenticated
  with check(author=(select auth.uid()) and approved_at is null);
create policy moderate on public.contributions for update to authenticated
  using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));
create policy discard on public.contributions for delete to authenticated using ((select private.is_library_owner(auth.uid())));
create function private.check_contribution() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    if auth.uid() is distinct from new.author or not exists(
       select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null and email is not null)
    then raise exception 'Confirme seu e-mail antes de participar.'; end if;
    perform pg_advisory_xact_lock(hashtext(new.author::text));
    if (select count(*) from public.contributions where author=new.author and created_at>now()-interval '1 hour')>=15
    then raise exception 'Limite de envios atingido. Tente de novo em uma hora.'; end if;
    if new.entry='review' then
      delete from public.contributions where author=new.author and target=new.target and entry='review' and approved_at is null;
    end if;
  else
    if not private.is_library_owner(auth.uid()) then raise exception 'Acesso restrito'; end if;
    if new.approved_at is not null and new.entry='review' then
      delete from public.contributions where author=new.author and target=new.target and entry='review'
        and approved_at is not null and id<>new.id;
    end if;
  end if;
  return new;
end $$;
revoke all on function private.check_contribution() from public,anon,authenticated;
create trigger validate_contribution before insert or update on public.contributions
  for each row execute function private.check_contribution();
-- O cadastro por e-mail pode ser aberto depois das regras acima.
drop trigger block_new_signups on auth.users;
