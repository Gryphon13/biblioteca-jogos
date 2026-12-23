-- Após universo.sql. O texto e a imagem compartilham as mesmas regras de leitura.
create table public.ug_extra (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 180),
  body text not null default '' check (length(body)<=50000),
  jpeg text check (length(jpeg) between 4 and 1200000 and left(jpeg,4)='/9j/'),
  alt text not null default '' check (length(alt)<=300),
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  featured boolean not null default false,
  check (published_at is null or (length(btrim(body))>0 and jpeg is not null)),
  check (not featured or published_at is not null)
);
create unique index ug_extra_one on public.ug_extra(featured) where featured;
alter table public.ug_extra enable row level security;
revoke all on public.ug_extra from public,anon,authenticated;
grant select on public.ug_extra to anon,authenticated;
grant insert(title,body,jpeg,alt), update(title,body,jpeg,alt,revision,updated_at,published_at,featured) on public.ug_extra to authenticated;
create policy extra_read on public.ug_extra for select to anon,authenticated using
  (published_at is not null or (select private.is_library_owner(auth.uid())));
create policy extra_new on public.ug_extra for insert to authenticated with check
  (published_at is null and not featured and (select private.is_library_owner(auth.uid())));
create policy extra_change on public.ug_extra for update to authenticated using
  ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));

-- A revisão evita sobrescrever mudanças de outra aba. A troca da capa é atômica.
create function public.ug_extra_edit(action text,item uuid,expected integer,fields jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare saved uuid;
begin
  if private.is_library_owner(auth.uid()) is not true then raise exception 'Acesso restrito'; end if;
  if action='draft' and item is null then
    insert into public.ug_extra(title,body,jpeg,alt)
    values(fields->>'title',fields->>'body',fields->>'jpeg',fields->>'alt') returning id into saved;
  elsif action in ('draft','edit') then
    update public.ug_extra set title=fields->>'title',body=fields->>'body',jpeg=fields->>'jpeg',alt=fields->>'alt',
      revision=revision+1,updated_at=now()
    where id=item and revision=expected and (published_at is null)=(action='draft') returning id into saved;
  elsif action='publish' then
    update public.ug_extra set published_at=now(),updated_at=now(),revision=revision+1
    where id=item and revision=expected and published_at is null returning id into saved;
  elsif action in ('feature','remove') then
    if action='feature' then
      update public.ug_extra set featured=false,revision=revision+1 where featured and id<>item;
    end if;
    update public.ug_extra set featured=(action='feature'),revision=revision+1
    where id=item and revision=expected and published_at is not null returning id into saved;
  end if;
  if saved is null then raise exception 'Reabra a edição atual'; end if;
  return saved;
end $$;
revoke all on function public.ug_extra_edit(text,uuid,integer,jsonb) from public,anon;
grant execute on function public.ug_extra_edit(text,uuid,integer,jsonb) to authenticated;
