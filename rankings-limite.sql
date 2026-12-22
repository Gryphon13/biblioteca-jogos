-- A cópia automática (revisão zero) participa das mesmas 12 posições da tela.
create or replace function private.ug_rank_trim() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(73249,hashtext(new.post));
 delete from public.ug_rank_versions where post=new.post and revision in (
   select revision from public.ug_rank_versions where post=new.post
   order by saved_at desc,revision desc offset 12
 );
 return null;
end $$;
revoke all on function private.ug_rank_trim() from public,anon,authenticated;
create trigger limitar_ranking after insert or update of saved_at on public.ug_rank_versions
for each row execute function private.ug_rank_trim();
