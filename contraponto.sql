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

-- Private working copies and version-bound approval. Device and mail settings are provisioned separately.
create table public.cp_desk(
 id text primary key references public.cp_articles on delete cascade,
 revision int not null default 1, base int not null, content jsonb not null,
 status text not null check(status in ('draft','review','published','archived')),
 changed_at timestamptz not null default now(), synced_at timestamptz, synced_revision int,
 substack_id bigint, conflict jsonb, resolved text,
 check(jsonb_typeof(content)='object' and length(trim(coalesce(content->>'title',''))) between 1 and 300)
);
create table public.cp_history(
 id text not null, revision int not null, content jsonb not null, status text not null,
 changed_at timestamptz not null, primary key(id,revision)
);
alter table public.cp_desk enable row level security;
alter table public.cp_history enable row level security;
revoke all on public.cp_desk,public.cp_history from public,anon,authenticated;
grant select,insert,update on public.cp_desk to authenticated;
grant select,insert on public.cp_history to authenticated;
grant select,insert,update on public.cp_desk,public.cp_history to service_role;
create policy desk_owner on public.cp_desk to authenticated using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));
create policy history_owner on public.cp_history to authenticated using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));
insert into public.cp_desk(id,base,content,status,changed_at)
select id,revision,content,status,updated_at
from public.cp_articles;
create function private.desk_new() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.cp_desk(id,base,content,status) values(new.id,new.revision,new.content,new.status);
 return new;
end $$;
create trigger desk_new after insert on public.cp_articles for each row execute function private.desk_new();
create function private.desk_change() returns trigger language plpgsql set search_path='' as $$
begin
 if old.content->>'source' like 'https://www.instagram.com/%' and
 ((new.content->>'source') is distinct from (old.content->>'source') or (new.content->>'original') is distinct from (old.content->>'original'))
 then raise exception 'Preserve a legenda e a fonte originais.'; end if;
 if (old.content,old.status,old.conflict,old.base) is distinct from (new.content,new.status,new.conflict,new.base) then
  insert into public.cp_history values(old.id,old.revision,old.content,old.status,old.changed_at);
  new.changed_at=now(); new.revision=old.revision+1;
 end if;
 return new;
end $$;
create trigger desk_change before update on public.cp_desk for each row execute function private.desk_change();
create function public.cp_approve(items jsonb) returns int language plpgsql security invoker set search_path='' as $$
declare it jsonb; w public.cp_desk; next_rev int; n int:=0;
begin
 if private.is_library_owner(auth.uid()) is not true then raise exception 'Restrito';end if;
 for it in select value from jsonb_array_elements(items) order by value->>'id' loop
  select * into strict w from public.cp_desk where id=it->>'id' and revision=(it->>'revision')::int for update;
  if w.conflict is not null or w.status not in ('review','draft') or nullif(trim(w.content->>'original'),'') is null or
    ((w.content->>'source' like '%instagram.com/%' or coalesce(w.content->>'track','')<>'') and
       (coalesce(trim(w.content->>'track'),'')='' or coalesce(w.content->>'youtube','') !~ '^https://((www\.|m\.|music\.)?youtube\.com/|youtu\.be/)'))
    then raise exception 'Revise o texto, a trilha e os conflitos antes de publicar.';end if;
  update public.cp_articles set status='published',content=w.content where id=w.id and revision=w.base returning revision into strict next_rev;
  update public.cp_desk set base=next_rev,status='published',resolved=null where id=w.id;
  n=n+1;
 end loop;
 return n;
end $$;
revoke all on function public.cp_approve(jsonb) from public,anon;
grant execute on function public.cp_approve(jsonb) to authenticated;
create function public.cp_shelve(item text,version int) returns int language plpgsql security invoker set search_path='' as $$
declare w public.cp_desk; rev int;
begin
 if private.is_library_owner(auth.uid()) is not true then raise exception 'Restrito';end if;
 select * into strict w from public.cp_desk where id=item and revision=version and conflict is null for update;
 update public.cp_articles set status='archived' where id=item and revision=w.base returning revision into strict rev;
 update public.cp_desk set status='archived',base=rev where id=item;
 return rev;
end $$;
revoke all on function public.cp_shelve(text,int) from public,anon;
grant execute on function public.cp_shelve(text,int) to authenticated;
revoke all on function private.desk_new(), private.desk_change() from public,anon,authenticated;
