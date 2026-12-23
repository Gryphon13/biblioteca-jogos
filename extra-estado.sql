-- Todas as mudanças passam pela mesma verificação de proprietário e revisão.
revoke insert(title,body,jpeg,alt),update(title,body,jpeg,alt,revision,updated_at,published_at,featured) on public.ug_extra from authenticated;
create function private.ug_extra_edit(action text,item uuid,expected integer,fields jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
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
  elsif action='unpublish' then
    update public.ug_extra set published_at=null,featured=false,updated_at=now(),revision=revision+1
    where id=item and revision=expected and published_at is not null returning id into saved;
  elsif action='delete' then
    delete from public.ug_extra where id=item and revision=expected and published_at is null returning id into saved;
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
revoke all on function private.ug_extra_edit(text,uuid,integer,jsonb) from public,anon;
grant execute on function private.ug_extra_edit(text,uuid,integer,jsonb) to authenticated;
create or replace function public.ug_extra_edit(action text,item uuid,expected integer,fields jsonb)
returns uuid language sql security invoker set search_path='' as $$
  select private.ug_extra_edit(action,item,expected,fields)
$$;
