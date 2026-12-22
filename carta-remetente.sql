-- Copia uma vez o remetente já utilizado nos avisos. Sem endereço pessoal no repositório.
create table private.ug_letter_sender(
 singleton boolean primary key check(singleton), email text not null
);
alter table private.ug_letter_sender enable row level security;
revoke all on private.ug_letter_sender from public,anon,authenticated;
insert into private.ug_letter_sender select true,email from auth.users
 where private.is_library_owner(id) and email_confirmed_at is not null;
grant select on private.ug_letter_sender to service_role;
create function public.ug_letter_sender() returns text language sql stable security invoker set search_path='' as $$
 select email from private.ug_letter_sender where singleton
$$;
revoke all on function public.ug_letter_sender() from public,anon,authenticated;
grant execute on function public.ug_letter_sender() to service_role;
