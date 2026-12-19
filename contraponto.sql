-- Apply after universo.sql. Published essays and their media share visibility.
create table public.cp_articles (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,80}$'),
  status text not null default 'draft' check(status in ('draft','review','published','archived')),
  content jsonb not null check(jsonb_typeof(content)='object' and length(trim(coalesce(content->>'title',''))) between 1 and 300),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  revision int not null default 1
);
create unique index cp_source on public.cp_articles ((content->>'source')) where coalesce(content->>'source','')<>'';
create table public.cp_images (
  article text references public.cp_articles on delete cascade,
  position smallint check(position>=0), jpeg text not null,
  primary key(article,position)
);
create table public.cp_comments (
  id uuid primary key default gen_random_uuid(),
  article text not null references public.cp_articles on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  alias text not null default 'Anônimo' check(length(trim(alias)) between 1 and 36 and alias not like '%@%'),
  message text not null check(length(trim(message)) between 1 and 1200),
  created_at timestamptz not null default now(), approved boolean not null default false,
  reply text check(length(reply)<=2400)
);
create index cp_comments_author on public.cp_comments(author,created_at);
create index cp_comments_article on public.cp_comments(article,approved);
alter table public.cp_articles enable row level security;
alter table public.cp_images enable row level security;
alter table public.cp_comments enable row level security;
revoke all on public.cp_articles,public.cp_comments,public.cp_images from public,anon,authenticated;
grant select on public.cp_articles,public.cp_images to anon,authenticated;
grant insert,update on public.cp_articles,public.cp_images to authenticated;
grant select(id,article,alias,message,created_at,approved,reply) on public.cp_comments to anon,authenticated;
grant insert(article,alias,message),update(approved,reply),delete on public.cp_comments to authenticated;
create policy cp_read on public.cp_articles for select to anon,authenticated using(status='published');
create policy cp_owner on public.cp_articles for all to authenticated
  using((select private.is_library_owner(auth.uid()))) with check((select private.is_library_owner(auth.uid())));
create policy cp_images_read on public.cp_images for select to anon,authenticated
  using(exists(select 1 from public.cp_articles a where a.id=article and a.status='published'));
create policy cp_images_owner on public.cp_images for all to authenticated
  using((select private.is_library_owner(auth.uid()))) with check((select private.is_library_owner(auth.uid())));
create policy cp_comment_read on public.cp_comments for select to anon,authenticated
  using(approved and exists(select 1 from public.cp_articles a where a.id=article and a.status='published'));
create policy cp_comment_owner on public.cp_comments for all to authenticated
  using((select private.is_library_owner(auth.uid()))) with check((select private.is_library_owner(auth.uid())));
create policy cp_submit on public.cp_comments for insert to authenticated
  with check(author=(select auth.uid()) and not approved and reply is null
    and exists(select 1 from public.cp_articles a where a.id=article and a.status='published'));
create function private.cp_version() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='UPDATE' then
    new.revision:=old.revision+1;
    if old.content->>'source' like 'https://www.instagram.com/%' and
      (new.content->>'original' is distinct from old.content->>'original' or new.content->>'source' is distinct from old.content->>'source')
      then raise exception 'Preserve a legenda e a fonte originais.'; end if;
  end if;
  new.updated_at:=now();
  if new.status='published' then
    if trim(coalesce(new.content->>'original',''))='' then raise exception 'Texto obrigatório'; end if;
    if tg_op='INSERT' or old.status<>'published' then new.published_at:=now(); end if;
  end if;
  return new;
end $$;
create trigger cp_version before insert or update on public.cp_articles for each row execute function private.cp_version();
create function private.cp_check_comment() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null and email is not null)
    then raise exception 'Confirme seu e-mail antes de participar.'; end if;
  perform pg_advisory_xact_lock(hashtext(new.author::text));
  if (select count(*) from public.cp_comments where author=new.author and created_at>now()-interval '1 hour')>=15
    then raise exception 'Limite de envios por hora.'; end if;
  return new;
end $$;
revoke all on function private.cp_check_comment() from public,anon,authenticated;
create trigger cp_check_comment before insert on public.cp_comments for each row execute function private.cp_check_comment();
