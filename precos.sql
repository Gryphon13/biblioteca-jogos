-- A vitrine só expõe itens públicos. Metas e avisos são privados.
create table public.ug_watch (
 key text primary key, title text not null, platform text not null default '',
 target integer check(target between 1 and 99999999), condition text not null default 'Novo' check(condition in ('Novo','Usado','Sebo','Todos')),
 notified_at timestamptz, created_at timestamptz default now()
);
create table public.ug_prices (
 id text primary key, work text references public.works(id) on delete cascade not null,
 item jsonb not null, checked timestamptz not null default now()
);
create table public.ug_market_links (
 id uuid primary key default gen_random_uuid(), key text not null, label text not null, url text not null check(url ~ '^https://[^[:space:]]+$'),
 unique(key,url)
);
create table public.ug_price_runs (
 id boolean primary key default true check(id), started timestamptz, finished timestamptz, result jsonb
);
insert into public.ug_price_runs(id) values(true);
alter table public.ug_watch enable row level security;
alter table public.ug_prices enable row level security;
alter table public.ug_market_links enable row level security;
alter table public.ug_price_runs enable row level security;
revoke all on public.ug_watch,public.ug_prices,public.ug_market_links,public.ug_price_runs from public,anon,authenticated;
grant select,insert,update,delete on public.ug_watch, public.ug_market_links to authenticated;
grant select on public.ug_price_runs to authenticated;
grant select on public.ug_prices,public.ug_market_links to anon,authenticated;
grant all on public.ug_prices,public.ug_watch,public.ug_market_links,public.ug_price_runs to service_role;
create policy watches_owner on public.ug_watch for all to authenticated using((select private.is_library_owner(auth.uid()))) with check((select private.is_library_owner(auth.uid())));
create policy runs_owner on public.ug_price_runs for select to authenticated using((select private.is_library_owner(auth.uid())));
create policy prices_visible on public.ug_prices for select to anon,authenticated using(exists(select 1 from public.works w where w.id=work and w.published and w.collected));
create index ug_prices_work on public.ug_prices(work);
create policy links_visible on public.ug_market_links for select to anon,authenticated using(true);
create policy links_edit on public.ug_market_links for all to authenticated using((select private.is_library_owner(auth.uid()))) with check((select private.is_library_owner(auth.uid())));
-- Mesmo agendador autenticado da Central. Nenhum segredo fica no cliente.
create function private.ug_check_prices() returns void language sql security definer set search_path='' as $$
 select net.http_post(url:='https://yasqxdskeawmpexwwmjj.supabase.co/functions/v1/ug-precos',
   headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',(select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
   body:='{}'::jsonb,timeout_milliseconds:=115000);
$$;
revoke all on function private.ug_check_prices() from public,anon,authenticated;
select cron.schedule('ug-precos','17 * * * *','select private.ug_check_prices()');
