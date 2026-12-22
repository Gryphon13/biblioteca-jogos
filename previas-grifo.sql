-- Edição independente da obra. Um registro contém somente dados destinados à prévia pública.
create table public.ug_preview_cards(
 code text primary key check(code ~ '^[a-z0-9][a-z0-9-]{0,59}$'),
 alias text unique check(alias ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(alias)<=60),
 heading text check(length(heading)<=155),
 summary text check(length(summary)<=240),
 picture text check(length(picture)<=4096 and picture ~ '^https://[^[:space:]]+$'),
 covers text[] check(cardinality(covers)<=4),
 updated timestamptz not null default now()
);
alter table public.ug_preview_cards enable row level security;
revoke all on public.ug_preview_cards from public,anon,authenticated;
grant select,insert,update on public.ug_preview_cards to authenticated;
create policy editor on public.ug_preview_cards for all to authenticated
 using((select private.is_library_owner(auth.uid()))) with check((select private.is_library_owner(auth.uid())));

insert into public.ug_links(slug,title,target)
 select 'carteiro',left(content->>'title',155),'#contraponto/ler/'||id from public.cp_articles
 where status='published' and id='c94deb97-6bc7-40c3-bad8-e6468253d94b' on conflict do nothing;

-- Somente o que é necessário para gerar os cartões. Nenhum grupo, estatística ou filtro privado.
create function private.ng_public_cards() returns jsonb language sql security definer stable set search_path='' as $$
 select jsonb_build_object('links',(
   select jsonb_agg(jsonb_build_object('slug',slug,'title',title,'target',
    case when kind='list' and target not in ('#colecoes?sem=Infantil','#livros?tipo=Mang%C3%A1','#livros?tipo=Livro') then null else target end,
    'kind',kind) order by created)
   from public.ug_links where active and (expires is null or expires>now()) and private.ng_valid(target)
   and not (kind='list' and target ~ '[?&](id|itens|prioridade)=')
 ),'edits',(select coalesce(jsonb_object_agg(c.code,to_jsonb(c)-'code'),'{}') from public.ug_preview_cards c
   where not exists(select from public.ug_links l where l.slug=c.code and (not active or expires<=now() or not private.ng_valid(target)))));
$$;
create function public.ng_public_cards() returns jsonb language sql security invoker stable set search_path='' as $$
 select private.ng_public_cards()
$$;
revoke all on function public.ng_public_cards(),private.ng_public_cards() from public,anon,authenticated;
grant execute on function public.ng_public_cards(),private.ng_public_cards() to anon,authenticated;

-- Origem por ensaio. Só agregados diários, sem identificação do leitor.
create table private.ug_paths(day date,essay text,channel text,visits int default 0,readings int default 0,posts int default 0,primary key(day,essay,channel));
alter table private.ug_paths enable row level security;
revoke all on private.ug_paths from public,anon,authenticated;
create function private.ug_path(item text,channel text,event text) returns void language plpgsql security definer set search_path='' as $$
declare h jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
begin
 if coalesce(h->>'origin','') not in ('https://www.universogryphon.com.br','https://universogryphon.com.br')
 or coalesce(h->>'user-agent','') ~* 'bot|crawl|spider|preview|headless|facebookexternalhit|whatsapp'
 or h->>'dnt'='1' or h->>'sec-gpc'='1' or coalesce(private.is_library_owner(auth.uid()),false)
 or coalesce(event,'') not in ('visit','reading','post')
 or not exists(select from public.cp_articles where id=item and status='published')
 or not (coalesce(channel,'') in ('instagram','whatsapp','grifo','leitor','qr','facebook','youtube','substack')
 or exists(select from private.ug_wa_groups where code=channel)) then return; end if;
 insert into private.ug_paths as d values((now() at time zone 'America/Sao_Paulo')::date,item,channel,(event='visit')::int,(event='reading')::int,(event='post')::int)
 on conflict on constraint ug_paths_pkey do update set visits=d.visits+excluded.visits,readings=d.readings+excluded.readings,posts=d.posts+excluded.posts;
end $$;
create function public.ug_path(item text,channel text,event text) returns void language sql security invoker set search_path='' as $$
 select private.ug_path(item,channel,event)
$$;
create function private.ug_path_report(days integer) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(r order by visits desc),'[]') from (
  select a.content->>'title' title,coalesce(g.name,p.channel) channel,sum(visits) visits,sum(readings) readings,sum(posts) posts
  from private.ug_paths p join public.cp_articles a on a.id=p.essay and a.status='published'
  left join private.ug_wa_groups g on g.code=p.channel
  where private.is_library_owner(auth.uid()) and p.day>=(now() at time zone 'America/Sao_Paulo')::date-greatest(1,least(365,days))+1
  group by a.id,a.content->>'title',p.channel,g.name) r
$$;
create function public.ug_path_report(days integer) returns jsonb language sql stable security invoker set search_path='' as $$
 select private.ug_path_report(days)
$$;
revoke all on function private.ug_path(text,text,text),public.ug_path(text,text,text),private.ug_path_report(integer),public.ug_path_report(integer) from public,anon,authenticated;
grant execute on function private.ug_path(text,text,text),public.ug_path(text,text,text) to anon,authenticated;
grant execute on function private.ug_path_report(integer),public.ug_path_report(integer) to authenticated;

-- Uma fila consolidada evita chamar o GitHub dentro da transação de publicação.
create table ug_dispatch.preview_queue (id boolean primary key default true check(id),changed timestamptz default now());
alter table ug_dispatch.preview_queue enable row level security;
revoke all on ug_dispatch.preview_queue from public,anon,authenticated;
create function ug_dispatch.ask_preview() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='published' or (tg_op='UPDATE' and old.status='published') then
   insert into ug_dispatch.preview_queue values(true,clock_timestamp()) on conflict(id) do update set changed=excluded.changed;
 end if;
 return new;
end $$;
revoke all on function ug_dispatch.ask_preview() from public,anon,authenticated;
create trigger cp_request_preview after insert or update of status,content on public.cp_articles for each row execute function ug_dispatch.ask_preview();
create function ug_dispatch.refresh_preview() returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  pat text;
  code integer;
  pending timestamptz;
begin
  select changed into pending from ug_dispatch.preview_queue; if pending is null then return; end if;
  select decrypted_secret into pat from vault.decrypted_secrets where name='ug_portal_actions';
  if nullif(trim(pat),'') is null then return; end if;
  begin
    perform ug_dispatch.http_set_curlopt('CURLOPT_TIMEOUT_MS','10000');
    select status into code from ug_dispatch.http((
      'POST',
      'https://api.github.com/repos/Gryphon13/biblioteca-jogos/actions/workflows/previas.yml/dispatches',
      array[ug_dispatch.http_header('Authorization','Bearer '||trim(pat)),
            ug_dispatch.http_header('User-Agent','Universo-Gryphon'),
            ug_dispatch.http_header('Accept','application/vnd.github+json')],
      'application/json',
      json_build_object('ref','main')::text
    )::ug_dispatch.http_request);
  exception when others then
    raise exception 'Falha na chamada do pedido de prévias';
  end;
  if code is null or code not between 200 and 299 then
    raise exception 'GitHub recusou o pedido de prévias (HTTP %)', code;
  end if;
 delete from ug_dispatch.preview_queue where changed=pending;
end $$;
revoke all on function ug_dispatch.refresh_preview() from public,anon,authenticated;
select cron.schedule('ug-preview-queue','* * * * *','select ug_dispatch.refresh_preview()');
