-- A identificação do curador depende da sessão autenticada pelo servidor.
create or replace function public.ug_curador() returns boolean
language sql stable security invoker set search_path='' as $$
  select coalesce(private.is_library_owner(auth.uid()),false)
$$;
revoke all on function public.ug_curador() from public,anon;
grant execute on function public.ug_curador() to authenticated;
