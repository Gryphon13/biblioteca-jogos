-- Versões privadas da Central. O salvamento automático não aprova nem agenda.
create table public.ug_rank_versions(
 post text not null check(post ~ '^[a-z0-9-]{1,80}$'),
 revision integer not null check(revision>=0),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<2200000),
 saved_at timestamptz not null default now(), primary key(post,revision)
);
alter table public.ug_rank_versions enable row level security;
revoke all on public.ug_rank_versions from public,anon,authenticated;
grant select,insert,update on public.ug_rank_versions to authenticated;
create policy ler on public.ug_rank_versions for select to authenticated using((select private.is_library_owner(auth.uid())));
create policy gravar on public.ug_rank_versions for insert to authenticated with check(revision=0 and (select private.is_library_owner(auth.uid())));
create policy retomar on public.ug_rank_versions for update to authenticated using(revision=0 and (select private.is_library_owner(auth.uid()))) with check(revision=0 and (select private.is_library_owner(auth.uid())));
create function private.ug_rank_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.content?'ranking' and old.content is distinct from new.content then
   insert into public.ug_rank_versions values(old.id,old.revision,old.content,old.updated_at) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function private.ug_rank_history() from public,anon,authenticated;
create trigger guardar_ranking after update of content on public.ug_divulgacao for each row execute function private.ug_rank_history();
