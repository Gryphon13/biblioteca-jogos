-- A Central mantém suas regras de revisão. Não gerar atalhos a partir de rascunhos do Extra.
drop trigger if exists ng_studio on public.ug_divulgacao;
create trigger ng_studio after insert or update of content,status on public.ug_divulgacao
  for each row when (new.content->>'extraId' is null) execute function private.ng_auto();

create function private.ug_extra_check_material() returns trigger language plpgsql security definer set search_path='' as $$
declare material jsonb; approved boolean;
begin
  if tg_table_name='ug_divulgacao' then
    material:=new.content;
    if tg_op='UPDATE' and old.content ? 'extraId' and (old.content->>'extraId') is distinct from (material->>'extraId')
      then raise exception 'Mantenha a referência ao Grifo Extra'; end if;
    if not (material ? 'extraId') or new.status='archived' then return new; end if;
    if new.status='draft' and material->>'extraStale'='true' then return new; end if;
  else
    select content,status='approved' and revision=new.revision into material,approved
      from public.ug_divulgacao where id=new.post for share;
    if not (material ? 'extraId') then return new; end if;
    if approved is not true then raise exception 'Aprove a versão revisada do Grifo Extra'; end if;
  end if;
  if material->>'extraStale'='true' or not exists(
    select from public.ug_extra where id=(material->>'extraId')::uuid and published_at is not null
    and updated_at=(material->>'extraStamp')::timestamptz for share
  ) then raise exception 'Revise o material com o Grifo Extra publicado'; end if;
  return new;
end $$;
revoke all on function private.ug_extra_check_material() from public,anon,authenticated;
create trigger z_extra_material before insert or update on public.ug_divulgacao
  for each row execute function private.ug_extra_check_material();
create trigger extra_kit before insert or update of requested on public.ug_kit_email
  for each row execute function private.ug_extra_check_material();
create trigger extra_story before insert or update of requested on public.ug_story_email
  for each row execute function private.ug_extra_check_material();
create trigger extra_agenda before insert or update of state on public.ug_envios
  for each row when (new.state in ('queued','running','sending','sent')) execute function private.ug_extra_check_material();

create function private.ug_extra_stale() returns trigger language plpgsql security definer set search_path='' as $$
declare item text;
begin
  for item in select id from public.ug_divulgacao
    where content->>'extraId'=old.id::text and status<>'archived' for update
  loop
    update public.ug_envios set state='canceled',updated=now(),result='Grifo Extra alterado. Revise a divulgação.'
      where post=item and state='queued';
    if exists(select from public.ug_envios where post=item and state in ('running','sending'))
      then raise exception 'Aguarde o envio em andamento'; end if;
    if not exists(select from public.ug_envios where post=item and state in ('sent','uncertain')) then
      update public.ug_divulgacao set content=content||'{"extraStale":true}'::jsonb,status='draft'
        where id=item and content->>'extraStale' is distinct from 'true';
    end if;
  end loop;
  return null;
end $$;
revoke all on function private.ug_extra_stale() from public,anon,authenticated;
create trigger extra_stale after update of updated_at,published_at,title,body,jpeg,alt or delete on public.ug_extra
  for each row execute function private.ug_extra_stale();
