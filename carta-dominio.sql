-- A autorização só pode ser ativada pelo administrador após autenticação do domínio.
alter table private.ug_letter_sender add column if not exists authenticated boolean not null default false;
update private.ug_letter_sender set email='carta@universogryphon.com.br', authenticated=false;
create or replace function public.ug_letter_sender() returns text language sql stable security invoker set search_path='' as $$
 select email from private.ug_letter_sender where singleton and authenticated and email='carta@universogryphon.com.br'
$$;
revoke all on function public.ug_letter_sender() from public,anon,authenticated;
grant execute on function public.ug_letter_sender() to service_role;
