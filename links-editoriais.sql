-- Links selecionados pelo proprietário. As notícias continuam em pinned_news.
create table public.ug_editorial_links (
 url text primary key check(url ~ '^https://[^[:space:]]+$' and length(url)<=1800),
 title text not null check(length(trim(title)) between 1 and 500),
 source text not null check(length(trim(source)) between 1 and 200),
 area text not null check(length(area) between 1 and 80),
 image text check(image is null or image ~ '^https://[^[:space:]]+$'),
 image_frame jsonb check(image_frame is null or image_frame::text ~ '^\[([0-9]{1,2}|100), ([0-9]{1,2}|100), (1[0-9]{2}|2[0-4][0-9]|250)\]$'),
 video boolean not null,
 date timestamptz not null default now(),
 slot smallint unique check(slot is null or (slot between 1 and 4 and video)),
 featured_at timestamptz
);
alter table public.ug_editorial_links enable row level security;
revoke all on public.ug_editorial_links from public,anon,authenticated;
grant select on public.ug_editorial_links to anon,authenticated,service_role;
grant insert,update(slot,featured_at) on public.ug_editorial_links to authenticated;
create policy leitura on public.ug_editorial_links for select to anon,authenticated using(true);
create policy gravar on public.ug_editorial_links for insert to authenticated
 with check ((select private.is_library_owner(auth.uid())));
create policy destacar on public.ug_editorial_links for update to authenticated
 using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));

create function public.ug_save_editorial(item jsonb,pin boolean)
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
