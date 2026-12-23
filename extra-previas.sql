-- Mesma fila de prévias do Contraponto. Só mudanças públicas geram pedidos.
create function ug_dispatch.extra_preview() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into ug_dispatch.preview_queue(id,changed) values(true,clock_timestamp())
    on conflict(id) do update set changed=excluded.changed;
  return new;
end $$;
revoke all on function ug_dispatch.extra_preview() from public,anon,authenticated;
create trigger extra_request_preview after update of published_at,title,body,jpeg,alt on public.ug_extra
  for each row when (new.published_at is not null or old.published_at is not null)
  execute function ug_dispatch.extra_preview();
