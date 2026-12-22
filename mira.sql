-- Uma seleção pública, alterável somente pela conta proprietária.
create table public.ug_mira (
  id integer primary key check(id=1),
  escolhas jsonb not null default '[]' check(jsonb_typeof(escolhas)='array'
    and jsonb_array_length(escolhas)<=5 and octet_length(escolhas::text)<18000)
);
alter table public.ug_mira enable row level security;
revoke all on public.ug_mira from public,anon,authenticated;
insert into public.ug_mira(id) values(1);
grant select on public.ug_mira to anon,authenticated;
grant update(escolhas) on public.ug_mira to authenticated;
create policy ler on public.ug_mira for select to anon,authenticated using(true);
create policy editar on public.ug_mira for update to authenticated
using ((select private.is_library_owner(auth.uid())))
with check ((select private.is_library_owner(auth.uid())));
