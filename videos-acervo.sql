-- A política de escrita existente continua exigindo o proprietário.
alter table public.ug_editorial_links add column if not exists archive_video boolean not null default false check(not archive_video or video);
grant update(area,archive_video) on public.ug_editorial_links to authenticated;
update public.ug_editorial_links set archive_video=true where video and url in (
 'https://www.youtube.com/watch?v=xcKd9OkMPcc','https://www.youtube.com/watch?v=0Cbip8wyuu0',
 'https://www.youtube.com/watch?v=OwB8gUsd-SQ');
create or replace function public.ug_save_editorial(item jsonb,pin boolean)
returns void language plpgsql security invoker set search_path='' as $$
declare
 entry public.ug_editorial_links;
 pos smallint;
begin
 if not coalesce((select private.is_library_owner(auth.uid())),false) then raise exception 'Acesso restrito'; end if;
 perform pg_advisory_xact_lock(714023);
 insert into public.ug_editorial_links(url,title,source,area,image,image_frame,video,date)
 values(item->>'url',item->>'title',item->>'source',item->>'area',nullif(item->>'image',''),nullif(item->'image_frame','null'::jsonb),(item->>'video')::boolean,coalesce((item->>'date')::timestamptz,now()))
 on conflict(url) do nothing;
 select * into strict entry from public.ug_editorial_links where url=item->>'url';
 if entry.video is distinct from (item->>'video')::boolean then raise exception 'Tipo diferente'; end if;
 if entry.video and item ? 'archive_video' then
   if coalesce(item->>'area','') not in ('Música','Games','Tela','Leituras','Mesa','Colecionismo','Tecnologia','Hardware','Áudio e Eletrônicos') then raise exception 'Categoria inválida'; end if;
   update public.ug_editorial_links set area=item->>'area',archive_video=(item->>'archive_video')::boolean where url=entry.url;
 end if;
 if pin and entry.video and entry.slot is null then
   select n into pos from generate_series(1,4) n where not exists
     (select 1 from public.ug_editorial_links where slot=n) order by n limit 1;
   if pos is null then raise exception 'Quatro vídeos já fixados'; end if;
   update public.ug_editorial_links set slot=pos,featured_at=null where url=entry.url;
 elsif pin and not entry.video and not exists(select 1 from public.pinned_news where url=entry.url) then
   if (select count(*) from public.pinned_news)>=4 then raise exception 'Quatro notícias já fixadas'; end if;
   insert into public.pinned_news(url,title,source,image,date) values(entry.url,entry.title,entry.source,entry.image,entry.date);
 end if;
end $$;
revoke all on function public.ug_save_editorial(jsonb,boolean) from public,anon;
grant execute on function public.ug_save_editorial(jsonb,boolean) to authenticated;
