-- Universo Gryphon · estrutura de 23/12/2026 · somente em uma instalação vazia.
begin;
set local search_path=public,pg_catalog;
-- Dependências circulares entre as funções são resolvidas após a criação.
set local check_function_bodies = off;

CREATE OR REPLACE FUNCTION private.block_new_signups()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if exists (select 1 from public.library_owner) then
    raise exception 'Novos cadastros estão desativados nesta biblioteca';
  end if;
  return new;
end;
$function$;
revoke all on function private.block_new_signups() from public, anon, authenticated, service_role;
grant execute on function private.block_new_signups() to service_role;

CREATE OR REPLACE FUNCTION private.check_contribution()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op='INSERT' then
    if auth.uid() is distinct from new.author or not exists(
       select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null and email is not null)
    then raise exception 'Confirme seu e-mail antes de participar.'; end if;
    perform pg_advisory_xact_lock(hashtext(new.author::text));
    if (select count(*) from public.contributions where author=new.author and created_at>now()-interval '1 hour')>=15
    then raise exception 'Limite de envios atingido. Tente de novo em uma hora.'; end if;
    if new.entry='review' then
      delete from public.contributions where author=new.author and target=new.target and entry='review' and approved_at is null;
    end if;
  else
    if not private.is_library_owner(auth.uid()) then raise exception 'Acesso restrito'; end if;
    if new.approved_at is not null and new.entry='review' then
      delete from public.contributions where author=new.author and target=new.target and entry='review'
        and approved_at is not null and id<>new.id;
    end if;
  end if;
  return new;
end $function$;
revoke all on function private.check_contribution() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.cp_check_comment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null and email is not null)
    then raise exception 'Confirme seu e-mail antes de participar.'; end if;
  perform pg_advisory_xact_lock(hashtext(new.author::text));
  if (select count(*) from public.cp_comments where author=new.author and created_at>now()-interval '1 hour')>=15
    then raise exception 'Limite de envios por hora.'; end if;
  return new;
end $function$;
revoke all on function private.cp_check_comment() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.cp_dispatch()
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare k uuid := gen_random_uuid(); job bigint;
begin
  delete from private.cp_sync_ticket where expires < now();
  insert into private.cp_sync_ticket values(k, now()+interval '2 minutes');
  select net.http_post(url:='https://projeto.invalid/functions/v1/contraponto-import',
    headers:=jsonb_build_object('Content-Type','application/json','x-cp-ticket',k),
    body:='{}'::jsonb, timeout_milliseconds:=90000) into job;
  return job;
end $function$;
revoke all on function private.cp_dispatch() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.cp_import_checked()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 update private.cp_health set instagram_request=private.cp_dispatch(),instagram_at=now() where singleton;
exception when others then update private.cp_health set instagram_error=true where singleton;
end $function$;
revoke all on function private.cp_import_checked() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.cp_monitor()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare cur private.cp_health; res net._http_response;
begin
 select * into cur from private.cp_health;
 if cur.instagram_request is not null and cur.instagram_at <now()-interval '3 minutes' then
    select * into res from net._http_response where id=cur.instagram_request;
    update private.cp_health set instagram_request=null,instagram_error=case when res.status_code=200 then coalesce(res.content::jsonb->'errors','[]'::jsonb)<>'[]'::jsonb else true end where singleton;
 end if;
 if to_char(now() at time zone 'America/Sao_Paulo','HH24:MI')='14:00' then perform private.cp_ping('check'); end if;
exception when others then
 update private.cp_health set instagram_request=null,instagram_error=true where singleton;
 if to_char(now() at time zone 'America/Sao_Paulo','HH24:MI')='14:00' then perform private.cp_ping('check'); end if;
end $function$;
revoke all on function private.cp_monitor() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.cp_ping(kind text)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare t uuid; req bigint;
begin
 delete from private.cp_delivery where created_at<now()-interval '35 days';
 insert into private.cp_delivery(mode) values(kind) returning ticket into t;
 select net.http_post(url:='https://projeto.invalid/functions/v1/cp-boletim',headers:=jsonb_build_object('Content-Type','application/json','x-cp-ticket',t::text),body:='{}'::jsonb,timeout_milliseconds:=30000) into req;
 update private.cp_delivery set request_id=req where ticket=t;
 return req;
end $function$;
revoke all on function private.cp_ping(kind text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.cp_verificar_acesso()
 RETURNS bigint
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select net.http_post(
   url:='https://projeto.invalid/functions/v1/ug-instagram',
   headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',
     (select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
   body:='{"action":"contraponto-access"}'::jsonb, timeout_milliseconds:=75000
 );
$function$;
revoke all on function private.cp_verificar_acesso() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.cp_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if tg_op='UPDATE' then
    new.revision:=old.revision+1;
    if old.content->>'source' like 'https://www.instagram.com/%' and
      (new.content->>'original' is distinct from old.content->>'original' or new.content->>'source' is distinct from old.content->>'source')
      then raise exception 'Preserve a legenda e a fonte originais.'; end if;
  end if;
  new.updated_at:=now();
  if new.status='published' then
    if trim(coalesce(new.content->>'original',''))='' then raise exception 'Texto obrigatório'; end if;
    if tg_op='INSERT' or old.status<>'published' then new.published_at:=now(); end if;
  end if;
  return new;
end $function$;
revoke all on function private.cp_version() from public, anon, authenticated, service_role;
grant execute on function private.cp_version() to public;

CREATE OR REPLACE FUNCTION private.desk_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if old.content->>'source' like 'https://www.instagram.com/%' and
 ((new.content->>'source') is distinct from (old.content->>'source') or (new.content->>'original') is distinct from (old.content->>'original'))
 then raise exception 'Preserve a legenda e a fonte originais.'; end if;
 if (old.content,old.status,old.conflict,old.base) is distinct from (new.content,new.status,new.conflict,new.base) then
  insert into public.cp_history values(old.id,old.revision,old.content,old.status,old.changed_at);
  new.changed_at=now(); new.revision=old.revision+1;
 end if;
 return new;
end $function$;
revoke all on function private.desk_change() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.desk_new()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 insert into public.cp_desk(id,base,content,status) values(new.id,new.revision,new.content,new.status);
 return new;
end $function$;
revoke all on function private.desk_new() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.game_card(g jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case when nullif(g->>'deletedAt','') is not null then
    jsonb_build_object('id',g->>'id','deletedAt',g->>'deletedAt')
  else (select jsonb_object_agg(key,value) from jsonb_each(g) where key in
    ('id','title','platform','console','extraConsoles','format','status','rating','priority','completion',
     'expansions','disliked','returnLater','trophiesEarned','trophiesTotal','critic','audience',
     'cover','coverPositionX','coverPositionY','updatedAt')) end;
$function$;
revoke all on function private.game_card(g jsonb) from public, anon, authenticated, service_role;
grant execute on function private.game_card(g jsonb) to public;

CREATE OR REPLACE FUNCTION private.is_library_owner(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.library_owner where owner_id = uid);
$function$;
revoke all on function private.is_library_owner(uid uuid) from public, anon, authenticated, service_role;
grant execute on function private.is_library_owner(uid uuid) to anon;
grant execute on function private.is_library_owner(uid uuid) to authenticated;
grant execute on function private.is_library_owner(uid uuid) to service_role;

CREATE OR REPLACE FUNCTION private.latest_radar()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with latest as (
    select d.content, j.updated
      from public.ug_envios j join public.ug_divulgacao d on j.post=d.id and j.revision=d.revision
     where j.state='sent' and d.id like 'agenda-%' and d.content->>'section'='#lancamentos'
       and jsonb_typeof(d.content->'items')='array'
     order by j.updated desc limit 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('title',left(x->>'title',140),
     'tag',left(x->>'tag',125),'year',extract(year from updated at time zone 'America/Sao_Paulo'),
     'month',extract(month from updated at time zone 'America/Sao_Paulo')) order by n),'[]'::jsonb)
  from latest cross join lateral jsonb_array_elements(content->'items') with ordinality as games(x,n)
  where n<=5 and length(x->>'title')>0
$function$;
revoke all on function private.latest_radar() from public, anon, authenticated, service_role;
grant execute on function private.latest_radar() to anon;
grant execute on function private.latest_radar() to authenticated;
grant execute on function private.latest_radar() to service_role;

CREATE OR REPLACE FUNCTION private.ng_auto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare dest text; previous_dest text;
begin
 if tg_table_name='cp_articles' then
   if new.status='published' then perform private.ng_generate('cp:'||new.id,new.content->>'title','#contraponto/ler/'||new.id,null); end if;
   return new;
 end if;
 -- Um Story independente não tem cartão. Um carrossel criado sem ficha
 -- pública continua sem atalho, ainda que outra versão informe uma seção.
 if new.content->>'storyOnly'='true' or (new.content->>'fromStory'='true' and new.content->>'workId' is null) then return new; end if;
 -- ng_generate confere a obra. Nunca substituir uma ficha retirada pela seção.
 dest:=coalesce('#obra/'||(new.content->>'workId'),new.content->>'section');
 if tg_op='UPDATE' and new.content is distinct from old.content then
   -- Na ug164 até uma pausa marcava o link como personalizado. Acompanhar só campos
   -- herdados da pauta anterior, sem tocar no nome ou destino editado à mão.
   previous_dest:=coalesce('#obra/'||(old.content->>'workId'),old.content->>'section');
   if new.content->>'headline' is distinct from old.content->>'headline' then
     update public.ug_links set title=left(coalesce(nullif(trim(new.content->>'headline'),''),'Universo Gryphon'),155)
       where origin='post:'||new.id and title=left(coalesce(nullif(trim(old.content->>'headline'),''),'Universo Gryphon'),155);
   end if;
 end if;
 if new.status<>'archived' then
   -- Uma rota incompatível não pode desfazer a retirada do título anterior.
   begin
     if previous_dest is not null and dest is not null and dest<>previous_dest then
       update public.ug_links set target=dest where origin='post:'||new.id and custom and target=previous_dest;
     end if;
     perform private.ng_generate('post:'||new.id,new.content->>'headline',dest,new.content->>'until');
   exception when check_violation or raise_exception then null;
   end;
 end if;
 return new;
exception when check_violation or raise_exception then
 -- Uma sugestão antiga com rota incompatível não deve impedir a gravação da pauta.
 return new;
end $function$;
revoke all on function private.ng_auto() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ng_generate(src text, heading text, dest text, deadline text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare code text; due timestamptz; n integer:=0; base text;
begin
 if dest is null or not private.ng_valid(dest) then return; end if;
 if deadline is not null and deadline<>'' then
   begin due:=deadline::timestamptz; exception when others then due:=null; end;
 end if;
 base:=case when src like 'cp:%' then 'ler' else 'post' end||'-'||left(md5(src),8);
 code:=base;
 loop
   begin
    insert into public.ug_links(slug,title,target,kind,origin,expires)
    values(code,left(coalesce(nullif(trim(heading),''),'Universo Gryphon'),155),dest,
      case when src like 'cp:%' then 'permanent' else 'campaign' end,src,due)
    on conflict(origin) do update set title=excluded.title,target=excluded.target,expires=excluded.expires
      where not public.ug_links.custom;
    exit;
   exception when unique_violation then
     n:=n+1; if n>8 then return; end if; code:=base||'-'||n;
   end;
 end loop;
end $function$;
revoke all on function private.ng_generate(src text, heading text, dest text, deadline text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ng_go(code text, via text, measure boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare dest text; h jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
begin
 if length(code)>60 then return null; end if;
 if not exists(select 1 from public.ug_links where slug=code) then
   code:=case code when 'lpslps' then 'lps' when 'livrosleituras' then 'livros'
    when 'contrapontocontraponto' then 'contraponto' when 'nodawnnodawn' then 'nodawn'
    when 'videosvideos' then 'videos' when 'mesaboardgames' then 'mesa'
    when 'arquivogrifonosso' then 'arquivo' when 'indicanamiradogrifo' then 'indica'
    when 'jogosbibliotecadejogos' then 'jogos' when 'ofertasofertas' then 'ofertas'
    when 'agendaagendadelancamentos' then 'agenda' when 'noticiasultimasnoticias' then 'noticias'
    else code end;
 end if;

 select l.target into dest from public.ug_links l where l.slug=code and l.active and (l.expires is null or l.expires>now());
 if dest is null or not private.ng_valid(dest) then return null; end if;
 if measure and h->>'origin' in ('https://nogrifo.com.br','https://www.nogrifo.com.br','https://www.universogryphon.com.br')
   and coalesce(h->>'user-agent','') !~* 'bot|spider|preview|crawler|headless|facebookexternalhit'
   and h->>'dnt' is distinct from '1' and h->>'sec-gpc' is distinct from '1'
   and (auth.uid() is null or private.is_library_owner(auth.uid()) is not true) then
   insert into public.ug_link_hits(slug,source) values(code,case when via in ('instagram','whatsapp','facebook','youtube','substack','google','qr','outros') then via else 'direto' end)
    on conflict(slug,day,source) do update set hits=public.ug_link_hits.hits+1;
 end if;
 return dest;
end $function$;
revoke all on function private.ng_go(code text, via text, measure boolean) from public, anon, authenticated, service_role;
grant execute on function private.ng_go(code text, via text, measure boolean) to anon;
grant execute on function private.ng_go(code text, via text, measure boolean) to authenticated;
grant execute on function private.ng_go(code text, via text, measure boolean) to service_role;

CREATE OR REPLACE FUNCTION private.ng_prepare()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 -- É seguro pausar um atalho cujo destino saiu do ar, sem editar mais nada.
 if tg_op='UPDATE' and old.active and not new.active
    and (to_jsonb(new)-'active')=(to_jsonb(old)-'active') then
   new.updated=clock_timestamp();
   return new;
 end if;
 -- Um ensaio pode estar temporariamente fora do ar. Permitir apenas a
 -- troca interna do título herdado, sem autorizar um novo destino inválido.
 if not private.ng_valid(new.target) and not (
   tg_op='UPDATE' and pg_trigger_depth()>1 and coalesce(new.origin like 'post:%',false)
   and (to_jsonb(new)-'title')=(to_jsonb(old)-'title')
 ) then raise exception 'Destino indisponível'; end if;
 if tg_op='UPDATE' then
   new.updated=clock_timestamp();
   if pg_trigger_depth()=1 and (new.origin is null or new.origin not like 'post:%'
       or (to_jsonb(new)-'active'-'updated') is distinct from (to_jsonb(old)-'active'-'updated'))
   then new.custom=true; end if;
 end if;
 return new;
end $function$;
revoke all on function private.ng_prepare() from public, anon, authenticated, service_role;

-- As edições do Grifo são instaladas em seguida por grifo-nosso.sql.
create or replace function private.ng_choice_valid(item text) returns boolean
language plpgsql stable set search_path='' as $$
declare ok boolean;
begin
 if exists(select from public.picks p join public.works w on w.id=p.work_id where p.id::text=item and w.published) then return true; end if;
 if to_regclass('public.ug_grifos') is null then return false; end if;
 execute 'select exists(select from public.ug_grifos where id::text=$1)' into ok using item;
 return ok;
end $$;
revoke all on function private.ng_choice_valid(text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ng_public_cards()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 -- O link pode existir desde o rascunho. Exigir a aprovação atual também
 -- nas edições avulsas do cartão. Links manuais não dependem de uma pauta.
 with hidden as (
   select l.slug from public.ug_links l
   where l.origin like 'post:%' and not exists (
     select from public.ug_divulgacao p where p.id=substr(l.origin,6) and p.status='approved'
       and p.content->>'storyOnly' is distinct from 'true'
       and (p.content->>'fromStory' is distinct from 'true' or p.content->>'workId' is not null)
       -- Também para atalhos antigos ou personalizados que apontam para uma seção.
       and (p.content->>'workId' is null or private.ng_valid('#obra/'||(p.content->>'workId')))
   )
 )
 select jsonb_build_object('links',(
   select jsonb_agg(jsonb_build_object('slug',slug,'title',title,'target',
    case when kind='list' and target not in ('#colecoes?sem=Infantil','#livros?tipo=Mang%C3%A1','#livros?tipo=Livro') then null else target end,
    'kind',kind) order by created)
   from public.ug_links where slug not in (select slug from hidden) and active and (expires is null or expires>now()) and private.ng_valid(target)
   and not (kind='list' and target ~ '[?&](id|itens|prioridade)=')
 ),'edits',(select coalesce(jsonb_object_agg(c.code,to_jsonb(c)-'code'-'generated_route'-'generated_volumes'),'{}') from public.ug_preview_cards c
   where c.code not in (select slug from hidden)
   and (exists(select from public.ug_links l where l.slug=c.code and l.active and (l.expires is null or l.expires>now()) and private.ng_valid(l.target))
        or (not exists(select from public.ug_links l where l.slug=c.code)
            and c.generated_route is not null))
   -- Um atalho válido não torna pública a personalização de uma obra retirada.
   and (c.generated_route is null or (
            case when c.generated_route like '#obra/series:%' then
              (select count(distinct v.value) from jsonb_each_text(case when jsonb_typeof(c.generated_volumes)='object'
                  then c.generated_volumes else '{}'::jsonb end) v join public.works w on w.id=v.key where w.published and w.collected)>=2
            else private.ng_valid(c.generated_route) end
            and (c.generated_route not like '#extras/%' or exists(select from public.ug_extra e where e.id::text=substr(c.generated_route,9) and e.published_at is not null))
            and (c.generated_route not like '#escolhas/%' or private.ng_choice_valid(substr(c.generated_route,11)))))));

$function$;
revoke all on function private.ng_public_cards() from public, anon, authenticated, service_role;
grant execute on function private.ng_public_cards() to anon;
grant execute on function private.ng_public_cards() to authenticated;

CREATE OR REPLACE FUNCTION private.ng_valid(dest text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select case when dest like '#contraponto/ler/%' then exists(select from public.cp_articles where id=substr(dest,18) and status='published')
 when dest like '#obra/%' then exists(select from public.ug_linkable where id=substr(dest,7))
 else true end
$function$;
revoke all on function private.ng_valid(dest text) from public, anon, authenticated, service_role;
grant execute on function private.ng_valid(dest text) to authenticated;
grant execute on function private.ng_valid(dest text) to service_role;

CREATE OR REPLACE FUNCTION private.publish_game()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op='DELETE' then
    if private.is_library_owner(old.owner_id) then delete from public.game_cards where id=old.id; end if;
  elsif private.is_library_owner(new.owner_id) then
    insert into public.game_cards values(new.id,private.game_card(new.data),new.updated_at)
    on conflict(id) do update set data=excluded.data,updated_at=excluded.updated_at;
  end if;
  return null;
end $function$;
revoke all on function private.publish_game() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_begin_scan()
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare run timestamptz:=clock_timestamp(); found_count int; total int;
begin
 if not pg_try_advisory_xact_lock(780142) or exists(select 1 from public.ug_scans where finished is null) then return -1;end if;
 create temporary table ug_index on commit drop as
 with base as (
  select n.*,private.ug_clean(n.title) as fullkey,private.ug_clean(n.creator) as author,
   private.ug_clean(concat_ws(' ',a.content->>'references',a.content->>'original',a.content->>'track',a.content->>'artist',a.content->>'composer',a.content->>'album',a.content->>'title')) as body
  from public.ug_linkable n left join public.cp_articles a on n.id='cp:'||a.id and a.status='published'
 ), clean as (
  select b.*,trim(regexp_replace(regexp_replace(fullkey,' (vol(ume)?|edicao|o jogo de tabuleiro|deluxe volume|edicao absoluta|omnibus)( |$).*','','g'),'^box ','')) as key from base b
 )
 select c.*,case
 when key ~ '\m(duna|dune)\M' then 'Duna'
 when key ~ '\m(batman|gotham|arkham)\M' then 'Batman'
 when key ~ '\m(star wars)\M' then 'Star Wars'
 when key ~ '\m(terra media|senhor dos aneis|hobbit|silmarillion|middle earth|lord of the rings)\M' then 'Terra-média'
 when key ~ '\m(game of thrones|guerra dos tronos)\M' then 'Game of Thrones'
 when key ~ '\m(samurai x|rurouni kenshin)\M' then 'Samurai X'
 when key ~ '\m(slay the spire|cuphead|dragon ball|berserk|the last of us|the witcher|spider man|harry potter|death stranding|one piece|naruto|resident evil|persona 5|attack on titan)\M' then substring(key from '\m(slay the spire|cuphead|dragon ball|berserk|the last of us|the witcher|spider man|harry potter|death stranding|one piece|naruto|resident evil|persona 5|attack on titan)\M')
 when key ~ '\mhomem aranha\M' then 'spider man'
 end as saga from clean c;
 analyze pg_temp.ug_index;
 total:=(select count(*) from pg_temp.ug_index);
 insert into public.ug_scans(started,scanned,grouped,counts) select run,total+(select count(*) from public.game_cards)-(select count(*) from pg_temp.ug_index where id like 'game:%'),total,jsonb_object_agg(kind,n) from (select kind,count(*) n from pg_temp.ug_index group by kind) t;
 with reps as (
   select distinct on (saga,kind) * from pg_temp.ug_index where saga is not null and kind<>'Contraponto'
   order by saga,kind,length(key),creator,case when id=nullif(current_setting('ug.obra_preferida',true),'') then 0 else 1 end,length(title),title,id
 ), ideas as (
   select a.id src,b.id dest,'adaptacao' mode,'Possível adaptação de “'||left(a.title,130)||'”. Confira a versão e os créditos.' why,2 ord
   from (select distinct on(kind,key) * from pg_temp.ug_index order by kind,key,length(title),title,id) a join pg_temp.ug_index b using(key)
   where a.kind in ('HQ','Livro','Mangá') and b.kind in ('Série','Anime','Filme') and length(a.key)>=4
   union all
   select a.id,b.id,'universo','Obras de mídias diferentes ligadas a '||case when a.saga='spider man' then 'Homem-Aranha' when a.saga=lower(a.saga) then initcap(a.saga) else a.saga end||'.',3
   from reps a join reps b on a.saga=b.saga and a.kind<b.kind
   union all
   select a.id,b.id,'dialogo','O ensaio faz referência a “'||left(b.title,130)||'”.',2
   from pg_temp.ug_index a join pg_temp.ug_index b on position(' '||b.fullkey||' ' in ' '||a.body||' ')>0
   where a.kind='Contraponto' and b.kind<>'Contraponto' and length(b.fullkey)>=9 and position(' ' in b.fullkey)>0
   union all
   select a.id,b.id,'dialogo','A música de '||left(b.creator,110)||' aproxima a escuta do álbum e a leitura deste ensaio.',3
   from pg_temp.ug_index a join pg_temp.ug_index b on position(' '||b.author||' ' in ' '||a.body||' ')>0
   where a.kind='Contraponto' and b.kind='LP' and length(b.author)>5
   union all
   select a.id,b.id,'dialogo','Dois momentos da trajetória de '||left(a.creator,110)||'.',4
   from pg_temp.ug_index a join pg_temp.ug_index b on a.author=b.author and a.id<b.id
   where a.kind='LP' and b.kind='LP' and length(a.author)>=4 and a.author not in ('various','varios','varios artistas','desconhecido','unknown artist') and a.key<>b.key
   union all
   select a.id,b.id,v.mode,v.why,1 from (values
   ('cp:DVHx5ylkfoj','lp-42','dialogo','Do silêncio entre as notas de Peace Piece ao piano de Bill Evans em Waltz for Debby.'),
   ('cp:DV2PPPsETtk','lp-9216088','dialogo','Within, faixa de Random Access Memories, acompanha o ensaio sobre inteligência artificial.'),
   ('cp:DWfKCcRkd3d','O Retrato de Dorian Gray','dialogo','O retrato de Dorian Gray permite pensar o que Narciso procura no próprio reflexo.'),
   ('cp:DWfKCcRkd3d','A Divina Comédia','dialogo','O Inferno de Dante passa da poesia à sinfonia de Liszt escolhida para o ensaio.'),
   ('cp:DVckvBWEZKY','cp:DVHx5ylkfoj','dialogo','Dois caminhos pelo cinema de Tarkovsky, com Rachmaninoff e Bill Evans.'),
   ('leitura-77','mesa-56534','universo','A disputa pelo controle de Arrakis no romance de Frank Herbert e no tabuleiro.'),
   ('leitura-74','imdb-tt0062622','dialogo','O livro de Clarke e o filme de Kubrick foram desenvolvidos em paralelo.'),
   ('mesa-41866','game:slay the spire','adaptacao','O jogo de tabuleiro transforma a construção de baralhos do videogame em uma experiência cooperativa.')
   ) v(src,dest,mode,why) join pg_temp.ug_index a on a.id=v.src join pg_temp.ug_index b on b.id=v.dest or b.title=v.dest
 ), ranked as (
   select distinct on (least(src,dest),greatest(src,dest)) * from ideas where src<>dest
   order by least(src,dest),greatest(src,dest),ord,src
 )
 insert into public.ug_connections(origin,target,modality,relation,candidate,automatic)
 select r.src,r.dest,r.mode,r.why,jsonb_build_object('title',n.title,'kind',n.kind,'creator',n.creator),true
 from ranked r join pg_temp.ug_index n on n.id=r.dest
 where not exists (select 1 from public.ug_connections x where (x.origin=r.src and 'imdb-'||x.imdb=r.dest) or (x.origin=r.dest and 'imdb-'||x.imdb=r.src))
 on conflict do nothing;
 get diagnostics found_count=row_count;
 -- Só dados públicos entram na busca. Uma consulta por título, mídia e versão útil.
 with seeds as (
  select id,kind,title,case when kind='LP' then author when kind='Contraponto' then case when id in ('cp:DVHx5ylkfoj','cp:DVckvBWEZKY') then 'stalker' else key end else key end term from pg_temp.ug_index
  where kind in ('Livro','Mangá','HQ','Board game','Game','Indie','LP','Contraponto','RPG de mesa')
 ), tasks as (
  select distinct on (s.term,m.kind) id,s.term,m.kind medium from seeds s cross join (values('movie'),('series')) m(kind)
  where length(s.term) between 5 and 82 and s.term not in ('various','varios','varios artistas','unknown','unknown artist','desconhecido')
  and (s.kind<>'LP' or m.kind='movie')
  order by s.term,m.kind,case s.kind when 'Livro' then 0 when 'HQ' then 1 when 'Mangá' then 2 when 'Game' then 4 else 3 end,length(title),title,id
 )
 insert into private.ug_scan_batch(started,origin,term,medium)
 select run,id,term,medium from tasks order by case when term in ('stalker','the last of us','the witcher','cuphead','dracula','coraline','the beatles','jaspion','berserk','game of thrones') then 0 else 1 end,term;
 update public.ug_scans set added=found_count,searches=(select count(*) from private.ug_scan_batch where started=run) where started=run;
 delete from public.ug_scans where finished<now()-interval '180 days';
 return found_count;
end $function$;
revoke all on function private.ug_begin_scan() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_check_prices()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select net.http_post(url:='https://projeto.invalid/functions/v1/ug-precos',
   headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',(select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
   body:='{}'::jsonb,timeout_milliseconds:=115000);
$function$;
revoke all on function private.ug_check_prices() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_clean(s text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
 select trim(regexp_replace(lower(regexp_replace(normalize(s,NFD),U&'[\0300-\036f]','','g')),'[^a-z0-9]+',' ','g'))
$function$;
revoke all on function private.ug_clean(s text) from public, anon, authenticated, service_role;
grant execute on function private.ug_clean(s text) to public;

CREATE OR REPLACE FUNCTION private.ug_clock()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 update public.ug_envios set state=case when state='sending' then 'uncertain' else 'failed' end,
 result='Execução interrompida. Confira o perfil antes de tentar novamente.',updated=now()
 where state in ('running','sending') and updated<now()-interval '10 minutes';
 if exists(select from public.ug_envios where state='queued' and due<=now()) then
   perform net.http_post(url:='https://projeto.invalid/functions/v1/ug-instagram',
     headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',(select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
     body:='{"action":"run"}'::jsonb,timeout_milliseconds:=100000);
 end if;
end $function$;
revoke all on function private.ug_clock() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_count(section_key text, first_source text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select private.ug_count(section_key,first_source,null);
$function$;
revoke all on function private.ug_count(section_key text, first_source text) from public, anon, authenticated, service_role;
grant execute on function private.ug_count(section_key text, first_source text) to anon;
grant execute on function private.ug_count(section_key text, first_source text) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_count(section_key text, first_source text, lang_key text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  country text:=upper(hdr->>'cf-ipcountry');
  placement text:=case when first_source in ('ig-bio','ig-pessoal','ig-profissional','ig-gryphon') then first_source end;
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if placement is not null then first_source:='instagram'; end if;
  if coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or section_key is null or section_key not in
      ('inicio','analises','favoritos','lancamentos','ofertas','games','biblioteca','colecoes','livros','mesa','sobre','instagram','escolhas','indica','comunidade','contraponto','contato','extras','noticias','acervo-videos','carta','fontes','radar')
     or first_source not in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app','qr')
     or (auth.uid() is not null and private.is_library_owner(auth.uid())) then return;
  end if;
  if country is null or country !~ '^[A-Z]{2}$' or country in ('XX','ZZ') then country:='??'; end if;
  insert into private.ug_traffic(day,metric,bucket,hits)
  select today,t.m,t.k,1 from (values
    ('page',section_key), ('origin',first_source),('country',country)
  ) as t(m,k) where t.m='page' or first_source is not null
  order by t.m,t.k
  on conflict(day,metric,bucket) do update set hits=private.ug_traffic.hits+1;
  if first_source is not null then
    insert into private.ug_detail(day,metric,bucket,hits)
    select today,m,k,1 from (values
      ('hour',to_char(now() at time zone 'America/Sao_Paulo','HH24')),
      ('placement',placement),
      ('language',case when lang_key is null then null when lang_key ~ '^[a-z]{2,3}$' then lang_key else 'und' end)
    ) as v(m,k) where k is not null order by m
    on conflict(day,metric,bucket) do update set hits=private.ug_detail.hits+1;
  end if;
end $function$;
revoke all on function private.ug_count(section_key text, first_source text, lang_key text) from public, anon, authenticated, service_role;
grant execute on function private.ug_count(section_key text, first_source text, lang_key text) to anon;
grant execute on function private.ug_count(section_key text, first_source text, lang_key text) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_dashboard(days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
  first_day date:=today-days+1;
begin
  if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
    raise exception 'Somente para a curadoria' using errcode='42501';
  end if;
  if days is null or days not in (1,7,21,30,90) then raise exception 'Período inválido'; end if;
  return jsonb_build_object(
    'totals',(select jsonb_agg(t) from private.ug_report(days) t),
    'extras',coalesce((select jsonb_agg(r order by r.title,r.id) from (
      select e.id,e.title,d.source,d.channel,g.name as group_name,
        sum(d.views) as views,sum(d.readings) as readings,sum(d.arrivals) as arrivals
      from private.ug_extra_counts d join public.ug_extra e on e.id=d.item and e.published_at is not null
      left join private.ug_wa_groups g on g.code=d.campaign
      where d.day between first_day and today
      group by e.id,e.title,d.source,d.channel,g.name
    ) r),'[]'::jsonb),
    'since',(select min(day) from private.ug_traffic),
    'details_since',(select min(day) from private.ug_detail),
    'daily',(select jsonb_agg(d order by d.day) from (
      select first_day-i as day,coalesce(sum(hits) filter(where metric='origin'),0) as visits,
        coalesce(sum(hits) filter(where metric='page'),0) as views
      from generate_series(1-days,days) as i
      left join private.ug_traffic on day=first_day-i group by 1
    ) d),
    'items',(with totals as (
      select metric,bucket,sum(hits) as hits from private.ug_detail where day between first_day and today group by 1,2
    ), named as (
      select t.metric,case t.metric
        when 'reading' then a.content->>'title'
        when 'article' then a.content->>'title'
        when 'game' then g.data->>'title'
        when 'book' then w.title
        when 'album' then concat_ws(' · ',w.title,w.creator)
        when 'board' then w.title
        else t.bucket end as label,t.hits
      from totals t
      left join public.cp_articles a on t.metric in ('article','reading') and a.id=t.bucket and a.status='published'
      left join public.game_cards g on g.id=case when t.metric='game' then t.bucket::uuid end
      left join public.works w on t.metric in ('album','book','board') and w.id=t.bucket and w.published
    ), ranked as (
      select metric,label,sum(hits) hits from named where nullif(label,'') is not null group by 1,2
    ) select jsonb_agg(r order by hits desc,label) from ranked r)
  );
end $function$;
revoke all on function private.ug_dashboard(days integer) from public, anon, authenticated, service_role;
grant execute on function private.ug_dashboard(days integer) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_drop_links()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare k text:=case when tg_table_name='cp_articles' then 'cp:'||old.id else old.id end;
begin delete from public.ug_connections where origin=k or target=k;return old;end $function$;
revoke all on function private.ug_drop_links() from public, anon, authenticated, service_role;
grant execute on function private.ug_drop_links() to public;

CREATE OR REPLACE FUNCTION private.ug_extra_check_material()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare material jsonb; approved boolean;
begin
  -- O dono confirmou um envio anterior. Não é uma nova divulgação do Extra.
  if tg_table_name='ug_envios' and tg_op='UPDATE' then
    if old.state='uncertain' and new.state='sent' and old.post=new.post
       and old.revision=new.revision and old.due=new.due and not new.manual then return new; end if;
  end if;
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
end $function$;
revoke all on function private.ug_extra_check_material() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_extra_edit(action text, item uuid, expected integer, fields jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
revoke all on function private.ug_extra_edit(action text, item uuid, expected integer, fields jsonb) from public, anon, authenticated, service_role;
grant execute on function private.ug_extra_edit(action text, item uuid, expected integer, fields jsonb) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_extra_stale()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
revoke all on function private.ug_extra_stale() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_monitor()
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 delete from public.ug_checks where at<now()-interval '30 days';
 return net.http_post(url:='https://projeto.invalid/functions/v1/ug-monitor',
 headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',(select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
 body:='{"action":"scan"}'::jsonb,timeout_milliseconds:=90000);
end $function$;
revoke all on function private.ug_monitor() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_new_connections()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare run public.ug_scans%rowtype; n int; sample text[];
begin
 select * into run from public.ug_scans where finished is not null and finished>now()-interval '7 days'
 and (notice='waiting' or (notice='retry' and attempts<3 and notice_at<now()-interval '45 minutes'))
 order by started desc limit 1 for update skip locked;
 if not found then return null;end if;
 select count(*),(array_agg(l.title||' → '||coalesce(t.title,c.candidate->>'title') order by c.found_at,c.id))[1:4]
 into n,sample from public.ug_connections c join public.ug_linkable l on l.id=c.origin left join public.ug_linkable t on t.id=c.target
 where c.automatic and c.state='pending' and c.found_at between run.started-interval '1 second' and run.finished
 and (c.target is null or t.id is not null);
 if run.added=0 or n=0 then
  update public.ug_scans set notice='empty',notice_at=now() where started=run.started;
  return null;
 end if;
 update public.ug_scans set notice='sending',notice_at=now(),attempts=attempts+1 where started=run.started;
 return jsonb_build_object('started',run.started,'total',n,'titles',sample);
end $function$;
revoke all on function private.ug_new_connections() from public, anon, authenticated, service_role;
grant execute on function private.ug_new_connections() to service_role;

CREATE OR REPLACE FUNCTION private.ug_nova_pauta()
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select net.http_post(url:='https://projeto.invalid/functions/v1/ug-instagram',
 headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',(select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
 body:='{"action":"digest"}'::jsonb,timeout_milliseconds:=30000);
$function$;
revoke all on function private.ug_nova_pauta() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_open(kind_key text, item_key text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  m text;
begin
  if coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or (auth.uid() is not null and private.is_library_owner(auth.uid()))
     or item_key is null or length(item_key) not between 1 and 100 then return; end if;
  case kind_key
    when 'receive' then
      if item_key in ('inicio','sobre','contraponto','ensaio') then m:='receive'; end if;
    when 'reading' then
      select 'reading' into m from public.cp_articles where id=item_key and status='published';
    when 'article' then
      select 'article' into m from public.cp_articles where id=item_key and status='published';
    when 'game' then
      if item_key ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
        select 'game' into m from public.game_cards where id=item_key::uuid and data->>'title' is not null;
      end if;
    when 'work' then
      select case when kind='LP' then 'album' when kind in ('Livro','Mangá','HQ') then 'book'
        when kind in ('Board game','RPG de mesa') then 'board' end into m
      from public.works where id=item_key and published;
    when 'indie' then
      if item_key in ('ficha','steam','site','trailer') then m:='indie'; end if;
    else return;
  end case;
  if m is null then return; end if;
  insert into private.ug_detail(day,metric,bucket,hits)
  values ((now() at time zone 'America/Sao_Paulo')::date,m,item_key,1)
  on conflict(day,metric,bucket) do update set hits=private.ug_detail.hits+1;
end $function$;
revoke all on function private.ug_open(kind_key text, item_key text) from public, anon, authenticated, service_role;
grant execute on function private.ug_open(kind_key text, item_key text) to anon;
grant execute on function private.ug_open(kind_key text, item_key text) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_path(item text, channel text, event text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
revoke all on function private.ug_path(item text, channel text, event text) from public, anon, authenticated, service_role;
grant execute on function private.ug_path(item text, channel text, event text) to anon;
grant execute on function private.ug_path(item text, channel text, event text) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_path_report(days integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(r order by visits desc),'[]') from (
  select a.content->>'title' title,coalesce(g.name,p.channel) channel,sum(visits) visits,sum(readings) readings,sum(posts) posts
  from private.ug_paths p join public.cp_articles a on a.id=p.essay and a.status='published'
  left join private.ug_wa_groups g on g.code=p.channel
  where private.is_library_owner(auth.uid()) and p.day>=(now() at time zone 'America/Sao_Paulo')::date-greatest(1,least(365,days))+1
  group by a.id,a.content->>'title',p.channel,g.name) r
$function$;
revoke all on function private.ug_path_report(days integer) from public, anon, authenticated, service_role;
grant execute on function private.ug_path_report(days integer) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_proteger_agenda()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if exists(select 1 from public.ug_envios where post=old.id and state in ('queued','running','sending','uncertain','sent')) then
   raise exception 'Envio ativo ou concluído. Cancele o agendamento antes de editar.';
 end if;
 return new;
end $function$;
revoke all on function private.ug_proteger_agenda() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_rank_history()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if old.content?'ranking' and (old.content-'reminderAt') is distinct from (new.content-'reminderAt') then
   insert into public.ug_rank_versions values(old.id,old.revision,old.content,old.updated_at) on conflict do nothing;
 end if;
 return new;
end $function$;
revoke all on function private.ug_rank_history() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_rank_trim()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform pg_advisory_xact_lock(73249,hashtext(new.post));
 delete from public.ug_rank_versions where post=new.post and revision in (
   select revision from public.ug_rank_versions where post=new.post
   order by saved_at desc,revision desc offset 12
 );
 return null;
end $function$;
revoke all on function private.ug_rank_trim() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_report(days integer)
 RETURNS TABLE(metric text, bucket text, hits bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
    raise exception 'Somente para a curadoria' using errcode='42501';
  end if;
  if days is null or days not in (1,7,21,30,90) then raise exception 'Período inválido'; end if;
  return query select t.metric,t.bucket,sum(t.hits)::bigint from private.ug_traffic t
    where t.day between today-(days-1) and today group by 1,2 order by 1,3 desc,2;
end $function$;
revoke all on function private.ug_report(days integer) from public, anon, authenticated, service_role;
grant execute on function private.ug_report(days integer) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_request_check(kind text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if kind is null or kind not in ('verify','import','scan') then return false;end if;
 insert into private.ug_last_command values(kind,now()) on conflict on constraint ug_last_command_pkey do update set started=now()
   where private.ug_last_command.started<now()-case when $1='import' then interval '5 minutes' else interval '1 minute' end;
 if not found then return false;end if;
 if kind='import' then
   if not exists(select 1 from private.cp_health where instagram_error and instagram_request is null) then return false;end if;
   perform private.cp_import_checked();
 elsif kind='verify' then
   perform private.ug_verificar_acesso();
   perform private.cp_verificar_acesso();
 end if;
 return true;
end $function$;
revoke all on function private.ug_request_check(kind text) from public, anon, authenticated, service_role;
grant execute on function private.ug_request_check(kind text) to service_role;

CREATE OR REPLACE FUNCTION private.ug_revisar_divulgacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Apenas o lembrete pode mudar sem criar uma revisão editorial.
  if new.status=old.status and old.status in ('approved','draft') and new.id=old.id
     and new.content is distinct from old.content
     and (new.content-'reminderAt')=(old.content-'reminderAt') then
    new.revision:=old.revision;
    new.approved_at:=old.approved_at;
    new.updated_at:=clock_timestamp();
    return new;
  end if;
  if new.content is distinct from old.content then new.status := 'draft'; end if;
  new.revision := old.revision+1;
  new.updated_at := now();
  new.approved_at := case when new.status='approved' then now() else null end;
  return new;
end $function$;
revoke all on function private.ug_revisar_divulgacao() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_scan_catalog()
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 run timestamptz; rec record; src record; entry jsonb; info jsonb; refid text; q text; meta_title text;
 total int:=0; done int:=0; bad int:=0; missing int:=0; affected int; pending int; ok boolean; mode text; why text; endpoint text; rid bigint;
begin
 if not pg_try_advisory_xact_lock(780142) then return 0;end if;
 select started into run from public.ug_scans where finished is null order by started limit 1;
 if run is null then return 0;end if;
 for rec in select b.*,r.status_code,r.content from private.ug_scan_batch b left join net._http_response r on b.request=r.id
  where b.started=run and b.request is not null and (r.id is not null or b.sent<now()-interval '4 minutes') order by b.id limit 24
 loop
  ok:=false;
  begin
   if rec.status_code=200 and rec.content is not null then
    info:=rec.content::jsonb;
    select * into src from public.ug_linkable where id=rec.origin;
    if not found then ok:=true;
    elsif rec.ref is null and jsonb_typeof(info->'metas')='array' then
      ok:=true;
      for entry in select value from jsonb_array_elements(info->'metas') limit 6 loop
        refid:=entry->>'id'; q:=private.ug_clean(entry->>'name');
        if src.kind='Contraponto' and rec.term='stalker' and refid<>'tt0079944' then continue;end if;
        if refid is null or refid!~'^tt[0-9]{6,12}$' or q is null then continue;end if;
        if (rec.term='the last of us' and refid<>'tt3581920') or (rec.term='berserk' and refid in ('tt0061398','tt6193470')) then continue;end if;
        if src.kind='LP' then
          if position(' '||rec.term||' ' in ' '||q||' ')=0 then continue;end if;
        elsif q<>rec.term or (src.kind='Game' and position(' ' in q)=0 and length(q)<9 and q not in ('cuphead','fallout','uncharted','warcraft','hitman','tekken','arcane','bioshock')) then continue;
        end if;
        if exists(select from public.ug_connections where origin=rec.origin and imdb=refid)
           or (src.kind='Mangá' and exists(select from public.ug_connections c join public.ug_linkable n on n.id=c.origin where c.imdb=refid and n.kind='Mangá'
             and (private.ug_clean(n.title)=rec.term or private.ug_clean(n.title) like rec.term||' %')))
           or exists(select from public.works where id='imdb-'||refid or score_url like '%/title/'||refid||'/' or link like '%/title/'||refid||'/')
           then continue;end if;
        update private.ug_scan_batch set request=null,ref=refid,tries=0 where id=rec.id;
        exit;
      end loop;
      if exists(select from private.ug_scan_batch where id=rec.id and ref is not null) then continue;end if;
    elsif rec.ref is not null and info='{}'::jsonb and rec.tries>=2 then
      -- A busca cita o título, mas o catálogo não tem ficha detalhada para ele.
      missing:=missing+1;ok:=true;
    elsif rec.ref is not null and coalesce(info->'meta'->>'imdb_id',info->'meta'->>'id')=rec.ref then
      entry:=info->'meta';
      if rec.ref='tt0079944' then entry:=entry||'{"releaseInfo":"1979"}'::jsonb;end if;
      meta_title:=left(trim(entry->>'name'),240);
      ok:=true;
      if length(meta_title)>0 and (entry->>'releaseInfo') ~ '^[0-9]{4}' and
       (src.kind<>'LP' or (entry->'genres') ?|array['Documentary','Music']) and
       (src.kind<>'Game' or (entry->>'releaseInfo')::text>='1980') and
       (rec.term<>'stalker' or src.kind<>'Contraponto' or rec.ref='tt0079944') and
       not exists(select from public.works w where lower(w.title)=lower(meta_title) and left(w.creator,4)=left(entry->>'releaseInfo',4) and w.kind in ('Filme','Série','Anime')) then
       mode:=case when src.kind in ('LP','Contraponto') then 'dialogo' when src.kind in ('Game','Board game','Indie','RPG de mesa') then 'universo' else 'adaptacao' end;
       why:=case when src.kind='LP' then 'O nome do artista aparece no título do filme. Confira se o registro dialoga com o álbum.'
        when src.kind='Contraponto' and rec.ref='tt0079944' then 'Stalker, de Andrei Tarkovsky, é o ponto de partida deste ensaio.'
        else 'Coincidência de título com '||left(src.title,104)||'. Confira se as obras estão relacionadas.' end;
       insert into public.ug_connections(origin,imdb,relation,modality,candidate,automatic)
       values(rec.origin,rec.ref,why,mode,jsonb_build_object('title',meta_title,'kind',case rec.medium when 'movie' then 'Filme' else 'Série' end,
        'creator',left(concat_ws(' · ',left(entry->>'releaseInfo',4),coalesce(entry->'director'->>0,entry->'writer'->>0)),240),
        'description','','genres','[]'::jsonb,'date',current_date,'score',case when entry->>'imdbRating' ~ '^[1-9](\.[0-9])?$' then (entry->>'imdbRating')::numeric end),true) on conflict do nothing;
       get diagnostics affected=row_count;
       total:=total+affected;
      end if;
    end if;
   end if;
  exception when others then
    if sqlstate not like '22%' and sqlstate not like '23%' then raise;end if;
    ok:=false;
  end;
  if not ok and rec.tries<2 then
    update private.ug_scan_batch set request=null where id=rec.id;
  else
    if not ok then bad:=bad+1;end if;
    delete from private.ug_scan_batch where id=rec.id;
    done:=done+1;
  end if;
 end loop;
 for rec in select * from private.ug_scan_batch where started=run and request is null order by (ref is null),id limit 10 loop
  endpoint:=case when rec.ref is null then 'catalog/'||rec.medium||'/top/search='||replace(rec.term,' ','%20')
    else 'meta/'||rec.medium||'/'||rec.ref end;
  select net.http_get('https://v3-cinemeta.strem.io/'||endpoint||'.json',timeout_milliseconds:=15000) into rid;
  update private.ug_scan_batch set request=rid,sent=now(),tries=tries+1 where id=rec.id;
 end loop;
 select count(*) into pending from private.ug_scan_batch where started=run;
 update public.ug_scans set added=added+total,processed=processed+done,errors=errors+bad,unlisted=unlisted+missing,updated=now(),finished=case when pending=0 then now() end where started=run;
 return pending;
end $function$;
revoke all on function private.ug_scan_catalog() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_share(channel text, kind_key text, item_label text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 group_id text;
 hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
begin
 if channel ~ '^owner_wa:[0-9a-f]{12}$' then
   group_id:=split_part(channel,':',2);
   channel:='owner_wa';
 end if;
 if coalesce(hdr->>'origin','') not in ('https://www.universogryphon.com.br','https://universogryphon.com.br','https://gryphon13.github.io')
    or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
    or hdr->>'dnt'='1' or hdr->>'sec-gpc'='1'
    or (auth.uid() is not null and private.is_library_owner(auth.uid()))
    or coalesce(channel,'') not in ('native','copy','whatsapp','visit','owner','owner_wa')
    or (channel in ('visit','owner','owner_wa') and kind_key not in ('page','work','article','extra','pick'))
    or coalesce(kind_key,'') not in ('page','work','article','extra','pick','news','video','release','offer')
    or length(btrim(coalesce(item_label,''))) not between 1 and 150
    or item_label ~* '(@|://|www\.|[[:cntrl:]]|[<>]|[0-9]{11,})' then return; end if;
 insert into private.ug_share_counts(day,method,category,label)
 values ((now() at time zone 'America/Sao_Paulo')::date,channel,kind_key,btrim(item_label))
 on conflict(day,method,category,label) do update set hits=private.ug_share_counts.hits+1;
 -- Archived codes still belong to their original campaigns. Unknown codes stay unassigned.
 if group_id is not null then
   insert into private.ug_wa_counts(day,code,category,label)
   select (now() at time zone 'America/Sao_Paulo')::date,code,kind_key,btrim(item_label)
   from private.ug_wa_groups where code=group_id
   on conflict(day,code,category,label) do update set hits=private.ug_wa_counts.hits+1;
 end if;
end $function$;
revoke all on function private.ug_share(channel text, kind_key text, item_label text) from public, anon, authenticated, service_role;
grant execute on function private.ug_share(channel text, kind_key text, item_label text) to anon;
grant execute on function private.ug_share(channel text, kind_key text, item_label text) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_extra_count(item_id uuid, source_key text, link_kind text, group_code text, event_kind text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  campaign_code text:='';
  headline text;
begin
  if coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')
    or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
    or hdr->>'dnt'='1' or hdr->>'sec-gpc'='1'
    or (auth.uid() is not null and private.is_library_owner(auth.uid()))
    or coalesce(source_key,'') not in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app','qr','interno')
    or coalesce(link_kind,'') not in ('owner','reader','unmarked')
    or coalesce(event_kind,'') not in ('view','arrival','reading') then return; end if;
  select title into headline from public.ug_extra where id=item_id and published_at is not null;
  if not found then return; end if;
  if link_kind='owner' and source_key='whatsapp' and group_code ~ '^[0-9a-f]{12}$'
    and exists(select from private.ug_wa_groups where code=group_code)
    then campaign_code:=group_code; end if;
  insert into private.ug_extra_counts as d(day,item,source,channel,campaign,views,readings,arrivals)
  values ((now() at time zone 'America/Sao_Paulo')::date,item_id,source_key,link_kind,campaign_code,
    (event_kind<>'reading')::int,(event_kind='reading')::int,(event_kind='arrival')::int)
  on conflict on constraint ug_extra_counts_pkey do update set
    views=d.views+excluded.views,readings=d.readings+excluded.readings,arrivals=d.arrivals+excluded.arrivals;
  if event_kind='arrival' and link_kind<>'unmarked' then
    perform private.ug_share(case when link_kind='reader' then 'visit' when source_key<>'whatsapp' then 'owner'
      when campaign_code='' then 'owner_wa' else 'owner_wa:'||campaign_code end,'extra',left(regexp_replace(headline,'[[:space:]]+',' ','g'),150));
  end if;
end $function$;
revoke all on function private.ug_extra_count(uuid,text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function private.ug_extra_count(uuid,text,text,text,text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.ug_extra_count(item_id uuid, source_key text, link_kind text, group_code text, event_kind text)
 RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path TO ''
AS $function$ select private.ug_extra_count(item_id,source_key,link_kind,group_code,event_kind) $function$;
revoke all on function public.ug_extra_count(uuid,text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.ug_extra_count(uuid,text,text,text,text) to anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_shares(days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
   raise exception 'Somente para a curadoria' using errcode='42501';
 end if;
 if days is null or days not in (1,7,21,30,90) then raise exception 'Período inválido'; end if;
 return (with counts as (
   select method,category,label,sum(hits) hits from private.ug_share_counts
   where day between today-days+1 and today group by method,category,label
 ), actions as (
   select * from counts where method in ('native','copy','whatsapp')
 ), ranking as (
   select category,label,sum(hits) hits from actions group by category,label order by hits desc,label,category limit 25
 ), owner_totals as (
   select category,label,sum(hits) hits,coalesce(sum(hits) filter(where method='owner_wa'),0) wa
   from counts where method in ('owner','owner_wa') group by category,label
 ), owner_top as (
   select category,label,hits from owner_totals order by hits desc,label,category limit 25
 ), wa_top as (
   select category,label,wa as hits from owner_totals where wa>0 order by wa desc,label,category limit 25
 ), group_items as (
   select code,category,label,sum(hits) hits from private.ug_wa_counts
   where day between today-days+1 and today group by code,category,label
 ), group_totals as (
   select code,sum(hits) hits,jsonb_agg(jsonb_build_object('category',category,'label',label,'hits',hits)
     order by hits desc,label,category) filter(where pos<=10) items
   from (select *,row_number() over(partition by code order by hits desc,label,category) pos from group_items) t
   group by code
 ), groups_report as (
   select g.name,g.active,coalesce(t.hits,0) hits,t.items from private.ug_wa_groups g
   left join group_totals t using(code) where g.active or t.hits>0
 ), landings as (
   select category,label,hits from counts where method='visit' order by hits desc,label,category limit 25
 )
 select jsonb_build_object(
  'methods',(select jsonb_object_agg(method,hits) from (select method,sum(hits) hits from actions group by method) m),
  'owner_visits',(select coalesce(sum(hits),0) from owner_totals),
  'owner_whatsapp',(select coalesce(sum(wa),0) from owner_totals),
  'owner_landings',(select jsonb_agg(o order by hits desc,label,category) from owner_top o),
  'whatsapp_landings',(select jsonb_agg(w order by hits desc,label,category) from wa_top w),
  'wa_groups',(select coalesce(jsonb_agg(g order by hits desc,lower(name)),'[]') from groups_report g),
  'visits',(select coalesce(sum(hits),0) from counts where method='visit'),
  'landings',(select jsonb_agg(l order by hits desc,label,category) from landings l),
  'ranking',(select jsonb_agg(r order by hits desc,label,category) from ranking r)
 ));
end $function$;
revoke all on function private.ug_shares(days integer) from public, anon, authenticated, service_role;
grant execute on function private.ug_shares(days integer) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  target text;
begin
  if coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or (auth.uid() is not null and private.is_library_owner(auth.uid()))
     or coalesce(kind_key,'') not in ('post','receive','reading')
     or coalesce(first_source,'') not in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app')
     or paired_read is null then return; end if;
  if placement_key='ensaio' then
    select content->>'substack_url' into target from public.cp_articles where id=item_key and status='published';
    if not found or (kind_key='post' and coalesce(target,'') !~* '^https://fabiosouzagyp[.]substack[.]com/p/[a-z0-9_-]+/?([?#].*)?$') then return; end if;
  elsif coalesce(placement_key,'') not in ('inicio','sobre','contraponto') or kind_key<>'receive'
    or item_key is distinct from '' or paired_read then return;
  end if;
  -- O painel anterior continua contabilizando cada ação uma única vez.
  if kind_key='reading' then perform private.ug_open('reading',item_key);
  elsif kind_key='receive' then perform private.ug_open('receive',placement_key); end if;
  insert into private.ug_substack_daily as d(day,essay,placement,source,post,subscribe,readings,paired)
    values((now() at time zone 'America/Sao_Paulo')::date,item_key,placement_key,first_source,
      (kind_key='post')::int,(kind_key='receive')::int,(kind_key='reading')::int,paired_read::int)
    on conflict(day,essay,placement,source) do update set post=d.post+excluded.post,
      subscribe=d.subscribe+excluded.subscribe,readings=d.readings+excluded.readings,paired=d.paired+excluded.paired;
end $function$;
revoke all on function private.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean) from public, anon, authenticated, service_role;
grant execute on function private.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean) to anon;
grant execute on function private.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_substack_report(days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
    raise exception 'Somente para a curadoria' using errcode='42501';
  end if;
  if days is null or days not in (1,7,21,30,90) then raise exception 'Período inválido'; end if;
  return (with activity as (
    select * from private.ug_substack_daily where day between today-days+1 and today
  ), detail as (
    select bucket,sum(hits) filter(where metric='article') as views,sum(hits) filter(where metric='reading') as readings
    from private.ug_detail where day between today-days+1 and today and metric in ('article','reading') group by bucket
  ), essays as (
    select a.id,a.content->>'title' as title,coalesce(d.views,0) as views,coalesce(d.readings,0) as readings
    from public.cp_articles a left join detail d on d.bucket=a.id where a.status='published'
  ), counts as (
    select essay,placement,source,sum(post) as post,sum(subscribe) as subscribe,sum(readings) as measured,sum(paired) as paired
    from activity group by essay,placement,source
  )
  select jsonb_build_object('since',(select min(day) from private.ug_substack_daily),
    'essays',(select jsonb_agg(e order by views desc,title) from essays e),
    'counts',(select jsonb_agg(c) from counts c)));
end $function$;
revoke all on function private.ug_substack_report(days integer) from public, anon, authenticated, service_role;
grant execute on function private.ug_substack_report(days integer) to authenticated;

CREATE OR REPLACE FUNCTION private.ug_verificar_acesso()
 RETURNS bigint
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select net.http_post(
   url:='https://projeto.invalid/functions/v1/ug-instagram',
   headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',
     (select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
   body:='{"action":"maintenance"}'::jsonb, timeout_milliseconds:=60000
 );
$function$;
revoke all on function private.ug_verificar_acesso() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.ug_wa_groups(action text, group_key text, group_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare clean text;
begin
 if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
   raise exception 'Somente para a curadoria' using errcode='42501';
 end if;
 if action in ('create','rename') then
   clean:=btrim(regexp_replace(coalesce(group_name,''),'[[:space:]]+',' ','g'));
   if length(clean) not between 1 and 60 then raise exception 'Nome inválido'; end if;
 end if;
 case action
   when 'list' then null;
   when 'create' then insert into private.ug_wa_groups(name) values(clean);
   when 'rename' then update private.ug_wa_groups set name=clean where code=group_key;
   when 'archive','restore' then update private.ug_wa_groups set active=(action='restore') where code=group_key;
   else raise exception 'Ação inválida';
 end case;
 if action<>'list' and not found then raise exception 'Grupo indisponível'; end if;
 return (select coalesce(jsonb_agg(g order by active desc,lower(name)),'[]') from private.ug_wa_groups g);
end $function$;
revoke all on function private.ug_wa_groups(action text, group_key text, group_name text) from public, anon, authenticated, service_role;
grant execute on function private.ug_wa_groups(action text, group_key text, group_name text) to authenticated;

CREATE OR REPLACE FUNCTION public.cp_append_draft(slug text, fields jsonb, photos text[])
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if fields->>'source' is null or fields->>'source' !~ '^https://www[.]instagram[.]com/(fabiosouza[.]psi/)?(p|reel|tv)/[a-zA-Z0-9_-]+/$'
    or split_part(rtrim(fields->>'source','/'),'/',-1) <> slug then raise exception 'Invalid post'; end if;
  insert into public.cp_articles(id,status,content)
    values(slug,'draft',fields||jsonb_build_object('images',cardinality(photos))) on conflict do nothing;
  if not found then return false; end if;
  insert into public.cp_images(article,position,jpeg)
    select slug,n-1,jpeg from unnest(photos) with ordinality as media(jpeg,n);
  return true;
end $function$;
revoke all on function public.cp_append_draft(slug text, fields jsonb, photos text[]) from public, anon, authenticated, service_role;
grant execute on function public.cp_append_draft(slug text, fields jsonb, photos text[]) to service_role;

CREATE OR REPLACE FUNCTION public.cp_approve(items jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare it jsonb; w public.cp_desk; next_rev int; n int:=0;
begin
 if private.is_library_owner(auth.uid()) is not true then raise exception 'Restrito';end if;
 for it in select value from jsonb_array_elements(items) order by value->>'id' loop
  select * into strict w from public.cp_desk where id=it->>'id' and revision=(it->>'revision')::int for update;
  if w.conflict is not null or w.status not in ('review','draft') or nullif(trim(w.content->>'original'),'') is null or
    ((w.content->>'source' like '%instagram.com/%' or coalesce(w.content->>'track','')<>'') and
       (coalesce(trim(w.content->>'track'),'')='' or coalesce(w.content->>'youtube','') !~ '^https://((www\.|m\.|music\.)?youtube\.com/|youtu\.be/)'))
    then raise exception 'Revise o texto, a trilha e os conflitos antes de publicar.';end if;
  update public.cp_articles set status='published',content=w.content where id=w.id and revision=w.base returning revision into strict next_rev;
  update public.cp_desk set base=next_rev,status='published',resolved=null where id=w.id;
  n=n+1;
 end loop;
 return n;
end $function$;
revoke all on function public.cp_approve(items jsonb) from public, anon, authenticated, service_role;
grant execute on function public.cp_approve(items jsonb) to authenticated;
grant execute on function public.cp_approve(items jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.cp_claim(ticket_id uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with used as (delete from private.cp_sync_ticket where ticket=ticket_id and expires>=now() returning 1)
  select exists(select from used);
$function$;
revoke all on function public.cp_claim(ticket_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.cp_claim(ticket_id uuid) to service_role;

CREATE OR REPLACE FUNCTION public.cp_mail_claim(t uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare kind text; issue_text text; recipient text; report jsonb; prev private.cp_health;
begin
 update private.cp_delivery set used_at=now() where ticket=t and used_at is null and created_at>now()-interval '3 minutes' returning mode into kind;
 if kind is null then return null; end if;
 select * into prev from private.cp_health for update;
 if prev.instagram_error then issue_text='A consulta semanal ao Instagram encontrou um erro. Confira a conexão da Meta antes de importar novos posts.';
 elsif prev.heartbeat<now()-interval '26 hours' then issue_text='O Mac está há mais de 26 horas sem sincronizar. Confira se ele está ligado, com acesso à internet e ao iCloud.';
 elsif exists(select 1 from public.cp_desk where conflict is not null) then issue_text='Há alterações simultâneas. Compare as versões na Curadoria para liberar o ensaio.';
 elsif exists(select 1 from public.cp_desk where synced_revision is distinct from revision and changed_at<prev.heartbeat-interval '5 minutes' and status<>'archived') then issue_text='O Mac não conseguiu sincronizar todas as versões. Confira os arquivos do cofre e o acesso ao iCloud.';
 elsif exists(select 1 from public.cp_desk where synced_revision is distinct from revision and changed_at<now()-interval '26 hours' and status<>'archived') then issue_text='Há ensaios sem confirmação de sincronização há mais de 26 horas.';
 end if;
 if kind='check' then
   if prev.problem is distinct from issue_text then update private.cp_health set problem=issue_text, sent_at=null, first_seen=now() where singleton;end if;
   if issue_text is null or (prev.problem=issue_text and prev.sent_at>now()-interval '7 days') then return jsonb_build_object('skip',true);end if;
 end if;
 select jsonb_build_object('mode',kind,'issue',issue_text,'drafts',count(*)filter(where status='draft'),'review',count(*)filter(where status='review'),'published',count(*)filter(where status='published'),'week',count(*)filter(where changed_at>now()-interval '7 days'),'missing',count(*)filter(where coalesce(content->>'track','')='' or coalesce(content->>'youtube','')=''),'conflicts',count(*)filter(where conflict is not null),'synced',count(*)filter(where synced_revision=revision),'total',count(*),'last',to_char(prev.heartbeat at time zone 'America/Sao_Paulo','DD/MM às HH24:MI')) into report from public.cp_desk where status<>'archived';
 return report;
end $function$;
revoke all on function public.cp_mail_claim(t uuid) from public, anon, authenticated, service_role;
grant execute on function public.cp_mail_claim(t uuid) to service_role;

CREATE OR REPLACE FUNCTION public.cp_mail_complete(t uuid, answer text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 update private.cp_delivery set result=answer where ticket=t and used_at is not null and result is null;
 if found and answer='sent' and exists(select 1 from private.cp_delivery where ticket=t and mode='check') then update private.cp_health set sent_at=now() where singleton;end if;
 return true;
end $function$;
revoke all on function public.cp_mail_complete(t uuid, answer text) from public, anon, authenticated, service_role;
grant execute on function public.cp_mail_complete(t uuid, answer text) to service_role;

CREATE OR REPLACE FUNCTION public.cp_publish_kit(article_id text, expected_revision integer, essay jsonb, post_id text, materials jsonb, story_text text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  rev integer;
  kit_revision integer;
begin
  if private.is_library_owner(auth.uid()) is not true then raise exception 'Acesso restrito'; end if;
  if (materials->>'section') is distinct from ('#contraponto/ler/'||article_id)
     or (materials->>'kind') is distinct from 'Contraponto'
     or post_id !~ '^cp-manual-[a-f0-9-]{36}$'
     or jsonb_array_length(materials->'items') not between 1 and 5
     then raise exception 'Material inválido'; end if;
  if expected_revision is null then
    insert into public.cp_articles(id,content,status) values(article_id,essay,'draft');
    select revision into strict rev from public.cp_desk where id=article_id;
  else
    update public.cp_desk set content=essay,status='draft'
      where id=article_id and revision=expected_revision and conflict is null and status in ('draft','review')
      returning revision into strict rev;
  end if;
  if public.cp_approve(jsonb_build_array(jsonb_build_object('id',article_id,'revision',rev))) is distinct from 1
    then raise exception 'Aprovação indisponível'; end if;
  insert into public.ug_divulgacao(id,content) values(post_id,materials) returning revision into kit_revision;
  insert into public.ug_story_captions(post,caption) values(post_id,story_text);
  return kit_revision;
end $function$;
revoke all on function public.cp_publish_kit(article_id text, expected_revision integer, essay jsonb, post_id text, materials jsonb, story_text text) from public, anon, authenticated, service_role;
grant execute on function public.cp_publish_kit(article_id text, expected_revision integer, essay jsonb, post_id text, materials jsonb, story_text text) to authenticated;
grant execute on function public.cp_publish_kit(article_id text, expected_revision integer, essay jsonb, post_id text, materials jsonb, story_text text) to service_role;

CREATE OR REPLACE FUNCTION public.cp_save_kit(article_id text, expected_revision integer, post_id text, materials jsonb, story_text text, previous_id text, previous_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  latest public.ug_divulgacao%rowtype;
  section_path text := '#contraponto/ler/'||article_id;
  saved_revision integer;
begin
  if private.is_library_owner(auth.uid()) is not true then raise exception 'Acesso restrito'; end if;
  if (materials->>'section') is distinct from section_path
     or (materials->>'kind') is distinct from 'Contraponto'
     or post_id !~ '^cp-manual-[a-f0-9-]{36}$'
     or coalesce(jsonb_array_length(materials->'items'),0) not between 1 and 5
     then raise exception 'Material inválido'; end if;

  -- Serializa duas abas sem escrever em cp_articles ou cp_desk.
  perform 1 from public.cp_articles where id=article_id and status='published'
    and revision=expected_revision for update;
  if not found then raise exception 'Confira a versão pública'; end if;
  select * into latest from public.ug_divulgacao
    where id like 'cp-manual-%' and content->>'section'=section_path
      and content->>'kind'='Contraponto' and status in ('draft','approved')
    order by updated_at desc,id desc limit 1 for update;
  if latest.content=materials and exists(select 1 from public.ug_story_captions
      where post=latest.id and caption=story_text) then
    return jsonb_build_object('id',latest.id,'revision',latest.revision,'updated_at',latest.updated_at);
  end if;
  if latest.id is distinct from previous_id or latest.revision is distinct from previous_revision
    then raise exception 'As artes foram alteradas em outra janela'; end if;

  -- Uma edição não substitui uma versão já enviada, programada ou registrada.
  insert into public.ug_divulgacao(id,content) values(post_id,materials) returning revision into saved_revision;
  insert into public.ug_story_captions(post,caption) values(post_id,story_text);
  return jsonb_build_object('id',post_id,'revision',saved_revision,'updated_at',now());
end $function$;
revoke all on function public.cp_save_kit(article_id text, expected_revision integer, post_id text, materials jsonb, story_text text, previous_id text, previous_revision integer) from public, anon, authenticated, service_role;
grant execute on function public.cp_save_kit(article_id text, expected_revision integer, post_id text, materials jsonb, story_text text, previous_id text, previous_revision integer) to authenticated;
grant execute on function public.cp_save_kit(article_id text, expected_revision integer, post_id text, materials jsonb, story_text text, previous_id text, previous_revision integer) to service_role;

CREATE OR REPLACE FUNCTION public.cp_shelve(item text, version integer)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare w public.cp_desk; rev int;
begin
 if private.is_library_owner(auth.uid()) is not true then raise exception 'Restrito';end if;
 select * into strict w from public.cp_desk where id=item and revision=version and conflict is null for update;
 update public.cp_articles set status='archived' where id=item and revision=w.base returning revision into strict rev;
 update public.cp_desk set status='archived',base=rev where id=item;
 return rev;
end $function$;
revoke all on function public.cp_shelve(item text, version integer) from public, anon, authenticated, service_role;
grant execute on function public.cp_shelve(item text, version integer) to authenticated;
grant execute on function public.cp_shelve(item text, version integer) to service_role;

CREATE OR REPLACE FUNCTION public.cp_synced(versions jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 update public.cp_desk d set synced_revision=d.revision,synced_at=now()
 from jsonb_each_text(versions) v where d.id=v.key and d.revision=v.value::int and d.conflict is null and d.synced_revision is distinct from d.revision;
 update private.cp_health set heartbeat=now() where singleton;return true;
end $function$;
revoke all on function public.cp_synced(versions jsonb) from public, anon, authenticated, service_role;
grant execute on function public.cp_synced(versions jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.latest_radar()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select private.latest_radar()
$function$;
revoke all on function public.latest_radar() from public, anon, authenticated, service_role;
grant execute on function public.latest_radar() to anon;
grant execute on function public.latest_radar() to authenticated;
grant execute on function public.latest_radar() to service_role;

CREATE OR REPLACE FUNCTION public.ng_catalog()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object('service',(select to_jsonb(s) from public.ug_link_service s),
 'links',coalesce((select jsonb_agg(to_jsonb(l)||jsonb_build_object('valid',private.ng_valid(l.target),'stats',coalesce(t.data,'[]')) order by l.created desc,l.slug)
 from public.ug_links l left join (select slug,jsonb_agg(jsonb_build_array(day,source,hits) order by day desc) data from public.ug_link_hits group by slug) t using(slug)),'[]'))
$function$;
revoke all on function public.ng_catalog() from public, anon, authenticated, service_role;
grant execute on function public.ng_catalog() to authenticated;
grant execute on function public.ng_catalog() to service_role;

CREATE OR REPLACE FUNCTION public.ng_go(code text, via text DEFAULT 'direto'::text, measure boolean DEFAULT false)
 RETURNS text
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.ng_go(code,via,measure)$function$;
revoke all on function public.ng_go(code text, via text, measure boolean) from public, anon, authenticated, service_role;
grant execute on function public.ng_go(code text, via text, measure boolean) to anon;
grant execute on function public.ng_go(code text, via text, measure boolean) to authenticated;
grant execute on function public.ng_go(code text, via text, measure boolean) to service_role;

CREATE OR REPLACE FUNCTION public.ng_list(dest text, suggested text, caption text, manual boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare chosen text; found_active boolean;
begin
 if not exists(select 1 from public.ug_link_service where ready) then return null; end if;
 if dest is null or dest !~ '^#(games-biblioteca|colecoes|livros|mesa|indica)([?]|$)' or length(dest)>100000 then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(67549213);
 select slug,active into chosen,found_active from public.ug_links
   where target=dest and kind in ('list','permanent') and (not manual or slug=suggested)
   order by active desc,created desc,slug limit 1;
 if chosen is not null then return case when found_active then chosen else '' end; end if;
 chosen:=suggested;
 if manual and exists(select 1 from public.ug_links where slug=chosen) then return null; end if;
 while chosen is null or exists(select 1 from public.ug_links where slug=chosen) loop
   chosen:='l-'||left(gen_random_uuid()::text,7);
 end loop;
 insert into public.ug_links(slug,title,target,kind) values(chosen,left(caption,155),dest,'list');
 return chosen;
end $function$;
revoke all on function public.ng_list(dest text, suggested text, caption text, manual boolean) from public, anon, authenticated, service_role;
grant execute on function public.ng_list(dest text, suggested text, caption text, manual boolean) to authenticated;
grant execute on function public.ng_list(dest text, suggested text, caption text, manual boolean) to service_role;

CREATE OR REPLACE FUNCTION public.ng_public_cards()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select private.ng_public_cards()
$function$;
revoke all on function public.ng_public_cards() from public, anon, authenticated, service_role;
grant execute on function public.ng_public_cards() to service_role;
grant execute on function public.ng_public_cards() to anon;
grant execute on function public.ng_public_cards() to authenticated;

CREATE OR REPLACE FUNCTION public.ug_agendar(p text, v integer, d timestamp with time zone, f text[])
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item public.ug_divulgacao%rowtype;
begin
 select * into item from public.ug_divulgacao where id=p and status='approved' and approved_at is not null and revision=v for update;
 if not found or f is null or cardinality(f) not between 1 and 20 then return false; end if;
 insert into public.ug_envios(post,revision,due,files,state,archive) values(p,v,d,f,'queued','{"works":[]}'::jsonb)
 on conflict(post) do update set revision=v,due=d,files=f,state='queued',result=null,updated=now(),container=null,archive=excluded.archive,link=null,media_id=null,manual=false
 where ug_envios.state in ('failed','canceled');
 return found;
end $function$;
revoke all on function public.ug_agendar(p text, v integer, d timestamp with time zone, f text[]) from public, anon, authenticated, service_role;
grant execute on function public.ug_agendar(p text, v integer, d timestamp with time zone, f text[]) to service_role;

CREATE OR REPLACE FUNCTION public.ug_approve_connection(proposal uuid, review jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 c public.ug_connections%rowtype;
 dest text;
 item_url text;
 item_title text:=trim(review->>'title');
 credit text:=trim(review->>'creator');
 item_kind text:=review->>'kind';
 viewing text:=nullif(review->>'watch_status','');
begin
 select * into c from public.ug_connections where id=proposal and state='pending' for update;
 if not found or not exists(select 1 from public.ug_linkable where id=c.origin) then raise exception 'Revisão indisponível'; end if;
 if nullif(trim(review->>'relation'),'') is null then raise exception 'Descreva a relação';end if;
 if c.imdb is null then
   if not exists(select 1 from public.ug_linkable where id=c.target) then raise exception 'Ficha não publicada';end if;
   update public.ug_connections set state='approved',relation=trim(review->>'relation'),modality=coalesce(review->>'modality',c.modality) where id=proposal;
   return c.target;
 end if;
 if item_kind not in ('Filme','Série','Anime') or item_kind is null then raise exception 'Tipo inválido'; end if;
 item_url:='https://www.imdb.com/title/'||c.imdb||'/';
 perform pg_advisory_xact_lock(hashtext(c.imdb));
 select id into dest from public.works where id='imdb-'||c.imdb or rtrim(score_url,'/')=rtrim(item_url,'/') or rtrim(link,'/')=rtrim(item_url,'/')
 or (kind=item_kind and lower(trim(title))=lower(item_title) and left(creator,4)=left(credit,4) and credit ~ '^[0-9]{4}') order by (id='imdb-'||c.imdb) desc limit 1;
 if dest is null then
   insert into public.works(id,title,creator,kind,description,genres,cover,link,published,collected,recommended,watch_status,watched,rating,personal_note,external_score,score_url,score_date)
   values('imdb-'||c.imdb,item_title,credit,item_kind,coalesce(review->>'description',''),array(select jsonb_array_elements_text(review->'genres')),
   'https://images.metahub.space/poster/small/'||c.imdb||'/img',item_url,true,false,(review->>'recommended')::boolean,viewing,coalesce(viewing='Já assisti',false),
   nullif(review->>'rating','')::smallint,coalesce(review->>'personal_note',''),(c.candidate->>'score')::numeric,item_url,(c.candidate->>'date')::date)
   returning id into dest;
 elsif dest is distinct from review->>'existing' or not exists(select 1 from public.works where id=dest and published) then
   raise exception 'Ficha já existente. Revise antes de associar.';
 end if;
 update public.ug_connections set state='approved',modality=coalesce(review->>'modality',c.modality),target=dest,relation=trim(review->>'relation') where id=proposal;
 return dest;
end $function$;
revoke all on function public.ug_approve_connection(proposal uuid, review jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_approve_connection(proposal uuid, review jsonb) to authenticated;
grant execute on function public.ug_approve_connection(proposal uuid, review jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.ug_contact_allow(sender_tag text, network_tag text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  tags text[]:=array['total','sender-'||sender_tag,'network-'||network_tag];
  limits int[]:=array[40,3,8];
  windows interval[]:=array[interval '24 hours',interval '1 hour',interval '1 hour'];
  i int;
begin
  if sender_tag is null or sender_tag !~ '^[0-9a-f]{32}$' or network_tag is null or network_tag !~ '^[0-9a-f]{32}$' then return false; end if;
  perform pg_advisory_xact_lock(17404021);
  delete from private.contact_quota where expires_at<=now();
  for i in 1..3 loop
    if exists(select 1 from private.contact_quota where bucket=tags[i] and hits>=limits[i]) then return false; end if;
  end loop;
  for i in 1..3 loop
    insert into private.contact_quota values(tags[i],now()+windows[i],1)
    on conflict(bucket) do update set hits=private.contact_quota.hits+1;
  end loop;
  return true;
end $function$;
revoke all on function public.ug_contact_allow(sender_tag text, network_tag text) from public, anon, authenticated, service_role;
grant execute on function public.ug_contact_allow(sender_tag text, network_tag text) to service_role;

CREATE OR REPLACE FUNCTION public.ug_count(section_key text, first_source text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select private.ug_count(section_key, first_source);
$function$;
revoke all on function public.ug_count(section_key text, first_source text) from public, anon, authenticated, service_role;
grant execute on function public.ug_count(section_key text, first_source text) to service_role;
grant execute on function public.ug_count(section_key text, first_source text) to anon;
grant execute on function public.ug_count(section_key text, first_source text) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_count(section_key text, first_source text, lang_key text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select private.ug_count(section_key,first_source,lang_key);
$function$;
revoke all on function public.ug_count(section_key text, first_source text, lang_key text) from public, anon, authenticated, service_role;
grant execute on function public.ug_count(section_key text, first_source text, lang_key text) to anon;
grant execute on function public.ug_count(section_key text, first_source text, lang_key text) to authenticated;
grant execute on function public.ug_count(section_key text, first_source text, lang_key text) to service_role;

CREATE OR REPLACE FUNCTION public.ug_curador()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(private.is_library_owner(auth.uid()),false)
$function$;
revoke all on function public.ug_curador() from public, anon, authenticated, service_role;
grant execute on function public.ug_curador() to authenticated;
grant execute on function public.ug_curador() to service_role;

CREATE OR REPLACE FUNCTION public.ug_dashboard(days integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select private.ug_dashboard(days) $function$;
revoke all on function public.ug_dashboard(days integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_dashboard(days integer) to service_role;
grant execute on function public.ug_dashboard(days integer) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_extra_edit(action text, item uuid, expected integer, fields jsonb)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select private.ug_extra_edit(action,item,expected,fields)
$function$;
revoke all on function public.ug_extra_edit(action text, item uuid, expected integer, fields jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_extra_edit(action text, item uuid, expected integer, fields jsonb) to authenticated;
grant execute on function public.ug_extra_edit(action text, item uuid, expected integer, fields jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.ug_feed_manual(p text, v integer, permalink text, collab text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare rev int;
begin
  rev:=public.ug_publicado_no_app(p,v,permalink);
  if rev is null then return null; end if;
  update public.ug_envios set manual=true,collaboration=collab
    where post=p and revision=rev and state='sent';
  if not found then raise exception 'Registro indisponível'; end if;
  return rev;
end $function$;
revoke all on function public.ug_feed_manual(p text, v integer, permalink text, collab text) from public, anon, authenticated, service_role;
grant execute on function public.ug_feed_manual(p text, v integer, permalink text, collab text) to service_role;

CREATE OR REPLACE FUNCTION public.ug_feed_queue(p text, v integer, d timestamp with time zone, f text[], invite boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if not public.ug_agendar(p,v,d,f) then return false; end if;
  update public.ug_envios set manual=false,collaboration=case when invite then 'pending' else 'solo' end
    where post=p and revision=v and state='queued';
  if not found then raise exception 'Agendamento indisponível'; end if;
  return true;
end $function$;
revoke all on function public.ug_feed_queue(p text, v integer, d timestamp with time zone, f text[], invite boolean) from public, anon, authenticated, service_role;
grant execute on function public.ug_feed_queue(p text, v integer, d timestamp with time zone, f text[], invite boolean) to service_role;

CREATE OR REPLACE FUNCTION public.ug_feed_report(days integer)
 RETURNS TABLE(headline text, manual boolean, collaboration text, day date)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select d.content->>'headline',e.manual,e.collaboration,(e.updated at time zone 'America/Sao_Paulo')::date
  from public.ug_envios e join public.ug_divulgacao d on e.post=d.id
  where e.state='sent' and d.content->>'storyOnly' is distinct from 'true' and days in (1,7,21,30,90)
    and (e.updated at time zone 'America/Sao_Paulo')::date between (now() at time zone 'America/Sao_Paulo')::date-days+1 and (now() at time zone 'America/Sao_Paulo')::date
  order by e.updated desc
$function$;
revoke all on function public.ug_feed_report(days integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_feed_report(days integer) to authenticated;
grant execute on function public.ug_feed_report(days integer) to service_role;

CREATE OR REPLACE FUNCTION public.ug_letter_health(op text, args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 h private.ug_letter_health%rowtype;
begin
 select * into strict h from private.ug_letter_health where singleton for update;
 if op='read' then
   if h.retry_at>now() then
     return jsonb_build_object('ready',case when h.failed then false else h.ready end,'pending',h.lease is not null);
   end if;
   update private.ug_letter_health set lease=gen_random_uuid(),retry_at=now()+interval '40 seconds'
     where singleton returning * into h;
   return jsonb_build_object('lease',h.lease,'ready',h.ready);
 end if;
 if op not in ('store','limited','failure') or h.lease is null or h.lease is distinct from (args->>'lease')::uuid then
   raise exception 'Consulta expirada';
 end if;
 if op='store' and jsonb_typeof(args->'ready')='boolean' then
   update private.ug_letter_health set ready=(args->>'ready')::boolean,checked_at=now(),
     retry_at=now()+interval '10 minutes',lease=null,failed=false where singleton returning * into h;
 else
   update private.ug_letter_health set lease=null,failed=(op='failure'),
     retry_at=now()+case when op='limited' then interval '10 minutes' else interval '1 minute' end
     where singleton returning * into h;
 end if;
 return jsonb_build_object('ready',h.ready);
end $function$;
revoke all on function public.ug_letter_health(op text, args jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_letter_health(op text, args jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.ug_letter_op(op text, args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 w date:=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date;
 edition private.ug_letter_issues%rowtype;
 member_row private.ug_letter_members%rowtype;
 n int; available int; ids jsonb;
begin
 if op='archive' then
   return jsonb_build_object('issues',coalesce((select jsonb_agg(jsonb_build_object('week',week,'subject',subject,'approved',approved) order by approved desc)
     from private.ug_letter_issues where approved is not null and sent_count>0),'[]'),
     'issue',(select jsonb_build_object('subject',subject,'body',body,'layout',layout) from private.ug_letter_issues
       where week=(args->>'week')::date and approved is not null and sent_count>0));
 end if;
 if op in ('review','save','send','resume','proof') and args->>'week' is not null then
   if (args->>'week')::date between w and w+6 or exists(select from private.ug_letter_issues where week=(args->>'week')::date) then
     w:=(args->>'week')::date;
   else return '{"changed":true}'; end if;
 end if;
 perform pg_advisory_xact_lock(732491015);
 delete from private.ug_letter_usage where stamp<now()-interval '24 hours';
 delete from private.ug_letter_members where confirmed is null and requested<now()-interval '48 hours';
 if op='pending' then
   return jsonb_build_object('ok',exists(select from private.ug_letter_members where token=(args->>'token')::uuid and confirmed is null and subscriber_ref=args->>'ref'));
 elsif op='cancel_lookup' then
   return jsonb_build_object('contact',(select contact_id from private.ug_letter_members where cancel_key=(args->>'token')::uuid));
 elsif op='confirmation_failed' then
   update private.ug_letter_members set token=null where token=(args->>'token')::uuid and confirmed is null;
   return '{}'::jsonb;
 elsif op='confirm' then
   update private.ug_letter_members set confirmed=now(),token=null,contact_id=(args->>'contact')::bigint where token=(args->>'token')::uuid and confirmed is null and subscriber_ref=args->>'ref' and (args->>'contact')::bigint>0;
   return jsonb_build_object('ok',found);
 elsif op='cancel' then
   delete from private.ug_letter_members where cancel_key=(args->>'token')::uuid;
   return jsonb_build_object('ok',true);
 elsif op='claim' then
   update private.ug_letter_receipts set state='started' where week=(args->>'week')::date and member=(args->>'id')::uuid and state='reserved';
   if not found then return '{}'::jsonb; end if;
   select * into member_row from private.ug_letter_members where id=(args->>'id')::uuid and confirmed is not null;
   return jsonb_build_object('claimed',true,'contact',member_row.contact_id,'ref',member_row.subscriber_ref,'cancel',member_row.cancel_key);
 elsif op='release' then
   update private.ug_letter_receipts set state='reserved' where week=(args->>'week')::date and member=(args->>'id')::uuid and state='started';
   return '{}'::jsonb;
 elsif op='finish' then
   update private.ug_letter_receipts set state=args->>'state' where week=(args->>'week')::date and member=(args->>'id')::uuid and state='started';
   if found and args->>'state'='accepted' then
     update private.ug_letter_issues set sent_count=sent_count+1 where week=(args->>'week')::date;
   end if;
   return '{}'::jsonb;
 end if;
 -- Limite móvel próprio e margem para os outros envios transacionais da conta.
 select greatest(0,least(240-coalesce(sum(quantity),0),coalesce((args->>'credits')::int,0)-40)) into available from private.ug_letter_usage;
 if op='subscribe' then
   if available<1 then return '{"blocked":true}'; end if;
   if length(coalesce(args->>'net',''))<16 or
     (select count(*) from private.ug_letter_usage where network=args->>'net' and stamp>now()-interval '1 hour')>=12 or
     (select count(*) from private.ug_letter_usage where network is not null)>=60 then return '{"limited":true}'::jsonb; end if;
   if coalesce(args->>'ref','') !~ '^[0-9a-f]{64}$' then return '{"blocked":true}'; end if;
   insert into private.ug_letter_members as m(subscriber_ref) values(args->>'ref')
     on conflict(subscriber_ref) do update set token=gen_random_uuid(),requested=now()
     where m.confirmed is null and (m.token is null or m.requested<now()-interval '1 hour') returning * into member_row;
   if not found then return '{}'::jsonb; end if;
   insert into private.ug_letter_usage(network,quantity) values(args->>'net',1);
   return jsonb_build_object('token',member_row.token,'cancel',member_row.cancel_key);
 end if;
 select count(*) into n from private.ug_letter_members where confirmed is not null;
 select * into edition from private.ug_letter_issues where week=w;
 -- Só reabre as reservas sem tentativa. Nunca reinicia uma entrega de resultado incerto.
 update private.ug_letter_receipts r set state='skipped'
   where week=w and state='reserved' and not exists(select from private.ug_letter_members m where m.id=r.member and confirmed is not null);
 select jsonb_agg(member order by member) into ids from private.ug_letter_receipts where week=w and state='reserved';
 if op='proof' then
   if edition.version is null or edition.version is distinct from (args->>'version')::uuid or available<1
     or args->>'approval' is distinct from 'PROVA' or edition.approved is not null then return '{"blocked":true}'; end if;
   insert into private.ug_letter_usage(quantity) values(1);
   return to_jsonb(edition);
 elsif op='resume' then
   if (args->>'week')::date is distinct from w or edition.approved is null or edition.version is distinct from (args->>'version')::uuid
     or args->>'approval' is distinct from 'RETOMAR' or ids is null or (args->>'count')::int is distinct from jsonb_array_length(ids)
     or available<1 then return '{"blocked":true}'; end if;
   select jsonb_agg(member) into ids from (select member from private.ug_letter_receipts where week=w and state='reserved' order by member limit least(20,available)) r;
   insert into private.ug_letter_usage(quantity) values(jsonb_array_length(ids));
   return jsonb_build_object('ids',ids,'week',w,'subject',edition.subject,'body',edition.body,'layout',edition.layout);
 elsif op in ('save','send') then
   if (args->>'week')::date is distinct from w or edition.approved is not null or
     edition.version is distinct from (args->>'version')::uuid then return '{"changed":true}'; end if;
   if op='save' then
     if edition.version is not null then
       insert into private.ug_letter_history(week,version,subject,body,layout) values(w,edition.version,edition.subject,edition.body,edition.layout);
       delete from private.ug_letter_history where week=w and version in
         (select version from private.ug_letter_history where week=w order by saved desc offset 12);
     end if;
     insert into private.ug_letter_issues(week,subject,body,layout) values(w,trim(args->>'subject'),trim(args->>'body'),args->'layout')
       on conflict(week) do update set subject=excluded.subject,body=excluded.body,layout=excluded.layout,version=gen_random_uuid()
       returning * into edition;
   else
     if edition.version is null or args->>'approval' is distinct from 'ENVIAR' or (args->>'count')::int is distinct from n or n<10 or available<1 then return '{"blocked":true}'; end if;
     update private.ug_letter_issues set approved=now(),audience=n where week=w;
     insert into private.ug_letter_usage(quantity) values(least(n,available,20));
     insert into private.ug_letter_receipts(week,member) select w,id from private.ug_letter_members where confirmed is not null;
     select jsonb_agg(member) into ids from (select member from private.ug_letter_receipts where week=w order by member limit least(20,available)) r;
     return jsonb_build_object('ids',ids,'week',w,'subject',edition.subject,'body',edition.body,'layout',edition.layout);
   end if;
 elsif op<>'review' then raise exception 'Operação inválida'; end if;
 return jsonb_build_object('week',w,'count',n,'available',available,'issue',to_jsonb(edition),
   'reserved',coalesce(jsonb_array_length(ids),0),
   'resumeAvailable',available,'accepted',coalesce(edition.sent_count,0),
   'uncertain',(select count(*) from private.ug_letter_receipts where week=w and state in ('started','unknown')),
   'history',coalesce((select jsonb_agg(to_jsonb(h) order by saved desc) from private.ug_letter_history h where week=w),'[]'),
   'issues',coalesce((select jsonb_agg(jsonb_build_object('week',week,'subject',subject,'approved',approved,'accepted',sent_count,'audience',audience) order by week desc) from private.ug_letter_issues),'[]'));
end $function$;
revoke all on function public.ug_letter_op(op text, args jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_letter_op(op text, args jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.ug_letter_sender()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select email from private.ug_letter_sender where singleton and authenticated and email='carta@universogryphon.com.br'
$function$;
revoke all on function public.ug_letter_sender() from public, anon, authenticated, service_role;
grant execute on function public.ug_letter_sender() to service_role;

CREATE OR REPLACE FUNCTION public.ug_mira_notes(previous jsonb, selection jsonb, excluded text[], notes jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  change jsonb;
begin
  if not coalesce(private.is_library_owner(auth.uid()),false) then
    raise exception 'Acesso restrito';
  end if;
  update public.ug_mira set escolhas=selection,dismissed=excluded
    where id=1 and escolhas=previous;
  if not found then raise exception 'Seleção alterada'; end if;
  for change in select value from jsonb_array_elements(notes) loop
    if not selection @> jsonb_build_array(jsonb_build_object('id',change->>'id')) then
      raise exception 'A ficha não está na seleção';
    end if;
    if change->>'id' like 'series:%' or change->>'id' like 'game:%' then
      update public.ug_mira set extras=jsonb_set(extras,array[change->>'id'],change->'value')
        where id=1 and extras->(change->>'id') is not distinct from (change->'original');
    else
      update public.works set personal_note=change->>'phrase',personal_mark=change->'mark',
        rating=case when change ? 'rating' then (change->>'rating')::smallint else rating end
      where id=change->>'id' and published and personal_note=change->>'before'
        and personal_mark is not distinct from (change->'oldmark')
        and (not (change ? 'rating') or rating is not distinct from (change->>'oldrating')::smallint);
    end if;
    if not found then raise exception 'Comentário alterado'; end if;
  end loop;
end $function$;
revoke all on function public.ug_mira_notes(previous jsonb, selection jsonb, excluded text[], notes jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_mira_notes(previous jsonb, selection jsonb, excluded text[], notes jsonb) to authenticated;
grant execute on function public.ug_mira_notes(previous jsonb, selection jsonb, excluded text[], notes jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.ug_new_connections()
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.ug_new_connections() $function$;
revoke all on function public.ug_new_connections() from public, anon, authenticated, service_role;
grant execute on function public.ug_new_connections() to service_role;

CREATE OR REPLACE FUNCTION public.ug_open(kind_key text, item_key text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.ug_open(kind_key,item_key) $function$;
revoke all on function public.ug_open(kind_key text, item_key text) from public, anon, authenticated, service_role;
grant execute on function public.ug_open(kind_key text, item_key text) to service_role;
grant execute on function public.ug_open(kind_key text, item_key text) to anon;
grant execute on function public.ug_open(kind_key text, item_key text) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_path(item text, channel text, event text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select private.ug_path(item,channel,event)
$function$;
revoke all on function public.ug_path(item text, channel text, event text) from public, anon, authenticated, service_role;
grant execute on function public.ug_path(item text, channel text, event text) to service_role;
grant execute on function public.ug_path(item text, channel text, event text) to anon;
grant execute on function public.ug_path(item text, channel text, event text) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_path_report(days integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select private.ug_path_report(days)
$function$;
revoke all on function public.ug_path_report(days integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_path_report(days integer) to service_role;
grant execute on function public.ug_path_report(days integer) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_publicado_no_app(p text, v integer, permalink text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item public.ug_divulgacao%rowtype;
begin
 if permalink is not null and permalink !~ '^https://www\.instagram\.com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$' then return null;end if;
 select * into item from public.ug_divulgacao where id=p and revision=v and status in ('draft','approved') for update;
 if not found or exists (select from public.ug_envios where post=p and state not in ('failed','canceled')) then return null;end if;
 if permalink is not null then
   perform pg_advisory_xact_lock(hashtext(split_part(permalink,'/',5)));
   if exists(select from public.ug_envios where post<>p and state='sent'
             and split_part(link,'/',5)=split_part(permalink,'/',5))
     then raise exception 'Este post já está no histórico.' using errcode='23505'; end if;
 end if;
 -- O registro manual é uma declaração de fato, não uma aprovação do Grifo antigo.
 if item.status='draft' and not (item.content ? 'grifoId') then
  update public.ug_divulgacao set status='approved' where id=p returning * into item;
 end if;
 insert into public.ug_envios(post,revision,state,due,updated,result,link,manual,archive)
 values(p,item.revision,'sent',now(),now(),'Publicação manual confirmada por você.',permalink,true,'{"works":[]}'::jsonb)
 on conflict(post) do update set archive=excluded.archive,manual=true,state='sent',revision=excluded.revision,due=now(),updated=now(),result=excluded.result,link=excluded.link,files='{}',container=null,media_id=null
 where ug_envios.state in ('failed','canceled');
 if not found then raise exception 'Já existe um envio';end if;
 return item.revision;
end $function$;
revoke all on function public.ug_publicado_no_app(p text, v integer, permalink text) from public, anon, authenticated, service_role;
grant execute on function public.ug_publicado_no_app(p text, v integer, permalink text) to service_role;

CREATE OR REPLACE FUNCTION public.ug_rate_series(key_id text, previous jsonb, patch jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if not coalesce(private.is_library_owner(auth.uid()),false)
   or key_id not like 'series:%' or length(key_id)>350 or jsonb_typeof(patch)<>'object'
   or patch-array['rating','personal_note','personal_mark']<>'{}'::jsonb
   or (patch->>'rating') !~ '^[1-5]$' or length(patch->>'personal_note')>400 then
    raise exception 'Avaliação inválida';
 end if;
 update public.ug_mira set extras=jsonb_set(extras,array[key_id],coalesce(extras->key_id,'{}'::jsonb)||patch)
 where id=1 and extras->key_id is not distinct from previous;
 if not found then raise exception 'A avaliação mudou. Atualize a página.'; end if;
end $function$;
revoke all on function public.ug_rate_series(key_id text, previous jsonb, patch jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_rate_series(key_id text, previous jsonb, patch jsonb) to authenticated;
grant execute on function public.ug_rate_series(key_id text, previous jsonb, patch jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.ug_report(days integer)
 RETURNS TABLE(metric text, bucket text, hits bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select * from private.ug_report(days);
$function$;
revoke all on function public.ug_report(days integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_report(days integer) to service_role;
grant execute on function public.ug_report(days integer) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_request_check(kind text)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.ug_request_check(kind) $function$;
revoke all on function public.ug_request_check(kind text) from public, anon, authenticated, service_role;
grant execute on function public.ug_request_check(kind text) to service_role;

CREATE OR REPLACE FUNCTION public.ug_reservar_kit(p text, v integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if not exists(select from public.ug_divulgacao where id=p and revision=v and status in ('draft','approved')) then return false;end if;
 insert into public.ug_kit_email(post,revision) values(p,v)
 on conflict(post) do update set revision=v,requested=now(),accepted=null
 where ug_kit_email.requested < now()-interval '1 minute';
 return found;
end $function$;
revoke all on function public.ug_reservar_kit(p text, v integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_reservar_kit(p text, v integer) to service_role;

CREATE OR REPLACE FUNCTION public.ug_reservar_story(p text, v integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if not exists(select from public.ug_divulgacao where id=p and revision=v and status in ('draft','approved')) then return false;end if;
 insert into public.ug_story_email(post,revision) values(p,v)
 on conflict(post) do update set revision=v,requested=now(),accepted=null
 where ug_story_email.requested < now()-interval '1 minute';
 return found;
end $function$;
revoke all on function public.ug_reservar_story(p text, v integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_reservar_story(p text, v integer) to service_role;

CREATE OR REPLACE FUNCTION public.ug_save_editorial(item jsonb, pin boolean)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;
revoke all on function public.ug_save_editorial(item jsonb, pin boolean) from public, anon, authenticated, service_role;
grant execute on function public.ug_save_editorial(item jsonb, pin boolean) to authenticated;
grant execute on function public.ug_save_editorial(item jsonb, pin boolean) to service_role;

CREATE OR REPLACE FUNCTION public.ug_set_highlights(section text, expected jsonb, items jsonb, entry jsonb DEFAULT NULL::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  actual jsonb;
  choice jsonb;
  pos integer:=0;
  target text;
  note jsonb;
begin
  if not coalesce(private.is_library_owner(auth.uid()),false) then raise exception 'Acesso restrito'; end if;
  perform pg_advisory_xact_lock(714023);
  if section='video' then
    select jsonb_agg(jsonb_build_object('id',url)||coalesce(annotation,'{}')
      order by featured_at desc nulls last,slot) into actual
      from public.ug_editorial_links where video and slot is not null;
  elsif section='news' then
    select jsonb_agg(jsonb_build_object('id',url)||coalesce(annotation,'{}')
      order by display_order nulls last,pinned_at desc,url) into actual from public.pinned_news;
  else raise exception 'Seção inválida'; end if;
  if coalesce(actual,'[]') is distinct from expected then raise exception 'Seleção alterada'; end if;
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)>4 or
    (select count(distinct value->>'id') from jsonb_array_elements(items))<>jsonb_array_length(items)
    then raise exception 'Seleção inválida'; end if;
  if entry is not null then
    if (entry->>'video')::boolean is distinct from (section='video') or
       not items @> jsonb_build_array(jsonb_build_object('id',entry->>'url'))
      then raise exception 'Ficha inválida'; end if;
    if section='video' or (entry->>'manual')::boolean then
      perform public.ug_save_editorial(entry,false);
    end if;
  end if;
  if section='video' then
    update public.ug_editorial_links set slot=null,featured_at=null,annotation=null where video and slot is not null;
  else
    -- Só a fixação é removida. O link manual continua em ug_editorial_links.
    delete from public.pinned_news where not items @> jsonb_build_array(jsonb_build_object('id',url));
  end if;
  for choice in select value from jsonb_array_elements(items) loop
    pos:=pos+1;
    target:=choice->>'id';
    note:=choice-'id';
    if jsonb_typeof(note)<>'object' or note-'phrase'-'mark'-'image'-'frame'-'headline'<>'{}'::jsonb
       or (note ? 'headline' and (jsonb_typeof(note->'headline')<>'string'
         or length(btrim(note->>'headline')) not between 1 and 500))
       or (note ? 'frame' and (note->'frame')::text !~ '^\[([0-9]{1,2}|100), ([0-9]{1,2}|100), (1[0-9]{2}|2[0-4][0-9]|250)\]$')
       or (note ? 'image' and (jsonb_typeof(note->'image')<>'string'
         or length(note->>'image')>4096 or note->>'image' !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$'))
       or (note ? 'phrase' and (jsonb_typeof(note->'phrase')<>'string' or length(note->>'phrase')>400))
       or (note ? 'mark' and (note->>'mark') !~ '^\[[0-9]{1,3}, [0-9]{1,3}\]$')
      then raise exception 'Frase inválida'; end if;
    if section='video' then
      update public.ug_editorial_links set slot=pos,annotation=note where video and url=target;
      if not found then raise exception 'Vídeo indisponível'; end if;
    else
      update public.pinned_news set display_order=pos,annotation=note where url=target;
      if not found then
        if target is distinct from entry->>'url' then raise exception 'Notícia indisponível'; end if;
        insert into public.pinned_news(url,title,source,image,summary,date,display_order,annotation)
          values(target,entry->>'title',entry->>'source',entry->>'image',entry->>'summary',
          coalesce((entry->>'date')::timestamptz,now()),pos,note);
      end if;
    end if;
  end loop;
end $function$;
revoke all on function public.ug_set_highlights(section text, expected jsonb, items jsonb, entry jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_set_highlights(section text, expected jsonb, items jsonb, entry jsonb) to authenticated;
grant execute on function public.ug_set_highlights(section text, expected jsonb, items jsonb, entry jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.ug_share(channel text, kind_key text, item_label text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.ug_share(channel,kind_key,item_label)$function$;
revoke all on function public.ug_share(channel text, kind_key text, item_label text) from public, anon, authenticated, service_role;
grant execute on function public.ug_share(channel text, kind_key text, item_label text) to service_role;
grant execute on function public.ug_share(channel text, kind_key text, item_label text) to anon;
grant execute on function public.ug_share(channel text, kind_key text, item_label text) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_shares(days integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$select private.ug_shares(days)$function$;
revoke all on function public.ug_shares(days integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_shares(days integer) to service_role;
grant execute on function public.ug_shares(days integer) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_signals()
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
select jsonb_build_object(
 'now',now(),
 'backup',(select jsonb_build_object('start',started,'at',saved_at,'warning',warning,'review',review) from private.ug_backup_health where singleton),
 'profiles',(select jsonb_object_agg(profile,jsonb_build_object('state',status,'at',checked_at,'rotation',rotation,'expiry',expires_at,'renewed',renewed_at,'estimated',estimated)) from public.ug_ig_access),
 'cp',(select jsonb_build_object('mac',heartbeat,'ig',instagram_at,'failed',instagram_error,'running',instagram_request is not null) from private.cp_health where singleton),
 'desk',(select jsonb_build_object('total',count(*),'waiting',count(*)filter(where synced_revision is distinct from revision),'synced',max(synced_at),
 'conflicts',count(*)filter(where conflict is not null),'work',count(*)filter(where status in ('draft','review')),
 'published',count(*)filter(where status='published'),'linked',count(*)filter(where status='published' and coalesce(content->>'substack_url','')<>''),
 'changed',max(changed_at)) from public.cp_desk where status<>'archived'),
 'comments',(select count(*) from public.cp_comments where not approved),
 'community',(select count(*) from public.contributions where approved_at is null),
 'drafts',(select count(*) from public.works where not published),
 'mail',(select jsonb_build_object('sent',max(created_at) filter(where result='sent'),'failed',max(created_at) filter(where result like 'failure%')) from private.cp_delivery),
 'feed',(select jsonb_build_object('published',max(updated)filter(where state='sent'),'failed',count(*)filter(where state in ('failed','uncertain')),
 'active',count(*)filter(where state in ('queued','running','sending')),'next',min(due)filter(where state='queued'),'processing',min(updated)filter(where state in ('running','sending'))) from public.ug_envios),
 'studio',(select count(*) from public.ug_divulgacao where status='draft'),
 'games',(select jsonb_build_object('changed',max(updated_at),'total',count(*)) from public.games where coalesce(data->>'deletedAt','')='')
)
$function$;
revoke all on function public.ug_signals() from public, anon, authenticated, service_role;
grant execute on function public.ug_signals() to service_role;

CREATE OR REPLACE FUNCTION public.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select private.ug_substack(kind_key,item_key,placement_key,first_source,paired_read)
$function$;
revoke all on function public.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean) from public, anon, authenticated, service_role;
grant execute on function public.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean) to service_role;
grant execute on function public.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean) to anon;
grant execute on function public.ug_substack(kind_key text, item_key text, placement_key text, first_source text, paired_read boolean) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_substack_report(days integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select private.ug_substack_report(days) $function$;
revoke all on function public.ug_substack_report(days integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_substack_report(days integer) to service_role;
grant execute on function public.ug_substack_report(days integer) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_uptime()
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(x order by x.day desc),'[]'::jsonb) from (
  select (at at time zone 'America/Sao_Paulo')::date as day, count(distinct id) as samples,
  coalesce(array_agg(distinct item->>'title')filter(where item->>'state'='error'
    -- O teste antigo de acesso à conta não aferia o serviço transacional.
    and (item->>'id'<>'mail' or jsonb_typeof(items->'mail')='object')),'{}') as errors,
  coalesce(array_agg(distinct item->>'title')filter(where item->>'state'='warn'),'{}') as warnings
  from public.ug_checks cross join lateral jsonb_array_elements(items->'items') item
  where at>=((now() at time zone 'America/Sao_Paulo')::date-29) at time zone 'America/Sao_Paulo'
  group by 1
 ) x
$function$;
revoke all on function public.ug_uptime() from public, anon, authenticated, service_role;
grant execute on function public.ug_uptime() to service_role;

CREATE OR REPLACE FUNCTION public.ug_wa_groups(action text, group_key text DEFAULT NULL::text, group_name text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.ug_wa_groups(action,group_key,group_name)$function$;
revoke all on function public.ug_wa_groups(action text, group_key text, group_name text) from public, anon, authenticated, service_role;
grant execute on function public.ug_wa_groups(action text, group_key text, group_name text) to service_role;
grant execute on function public.ug_wa_groups(action text, group_key text, group_name text) to authenticated;

CREATE OR REPLACE FUNCTION public.ug_worker_ok(bearer text)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from vault.decrypted_secrets where name='ug_ig_worker' and decrypted_secret=bearer)
$function$;
revoke all on function public.ug_worker_ok(bearer text) from public, anon, authenticated, service_role;
grant execute on function public.ug_worker_ok(bearer text) to service_role;

CREATE OR REPLACE FUNCTION ug_dispatch.ask_cards()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 insert into ug_dispatch.cards_queue values(true,clock_timestamp()) on conflict(id) do update set changed=excluded.changed;
 return null;
end $function$;
revoke all on function ug_dispatch.ask_cards() from public, anon, authenticated, service_role;

-- O monitor atesta que consultou o GitHub e não há execução ativa.
-- Só repor uma geração atrasada após sucesso. Falhas seguem visíveis no painel.
CREATE OR REPLACE FUNCTION ug_dispatch.watch_cards()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare completed timestamptz;
begin
 if new.items->'cardsIdle' is distinct from 'true'::jsonb
    or new.items#>>'{lastCards,conclusion}' is distinct from 'success'
    or new.at not between now()-interval '10 minutes' and now()
    or exists(select from ug_dispatch.cards_queue) then return null; end if;
 begin
   completed:=(new.items#>>'{lastCards,updated_at}')::timestamptz;
 exception when invalid_datetime_format or datetime_field_overflow then return null;
 end;
 if completed is null or not isfinite(completed) or completed>now()-interval '110 minutes' then return null; end if;
 -- Consultas repetidas ou simultâneas da Curadoria não multiplicam os pedidos.
 insert into private.ug_last_command(kind,started) values('cards',now())
 on conflict(kind) do update set started=excluded.started
   where private.ug_last_command.started<=now()-interval '1 hour';
 if found then
   insert into ug_dispatch.cards_queue(id,changed) values(true,clock_timestamp()) on conflict(id) do nothing;
 end if;
 return null;
end $function$;
revoke all on function ug_dispatch.watch_cards() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION ug_dispatch.ask_preview()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.status='published' or (tg_op='UPDATE' and old.status='published') then
   insert into ug_dispatch.preview_queue values(true,clock_timestamp()) on conflict(id) do update set changed=excluded.changed;
 end if;
 return new;
end $function$;
revoke all on function ug_dispatch.ask_preview() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION ug_dispatch.extra_preview()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into ug_dispatch.preview_queue(id,changed) values(true,clock_timestamp())
    on conflict(id) do update set changed=excluded.changed;
  return new;
end $function$;
revoke all on function ug_dispatch.extra_preview() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION ug_dispatch.refresh_cards()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  pat text;
  code integer;
  pending timestamptz;
begin
  select changed into pending from ug_dispatch.cards_queue; if pending is null then return; end if;
  select decrypted_secret into pat from vault.decrypted_secrets where name='ug_nogrifo_actions';
  if nullif(trim(pat),'') is null then return; end if;
  begin
    perform ug_dispatch.http_set_curlopt('CURLOPT_TIMEOUT_MS','10000');
    select status into code from ug_dispatch.http((
      'POST',
      'https://api.github.com/repos/Gryphon13/nogrifo/actions/workflows/cartoes.yml/dispatches',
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
 delete from ug_dispatch.cards_queue where changed=pending;
end $function$;
revoke all on function ug_dispatch.refresh_cards() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION ug_dispatch.refresh_portal()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  pat text;
  code integer;
  minute_tag text := to_char(now() at time zone 'UTC','MI');
begin
  if minute_tag not in ('12','42') then return; end if;
  select decrypted_secret into pat from vault.decrypted_secrets where name='ug_portal_actions';
  if nullif(trim(pat),'') is null then return; end if;
  begin
    perform ug_dispatch.http_set_curlopt('CURLOPT_TIMEOUT_MS','10000');
    select status into code from ug_dispatch.http((
      'POST',
      'https://api.github.com/repos/Gryphon13/biblioteca-jogos/actions/workflows/portal.yml/dispatches',
      array[ug_dispatch.http_header('Authorization','Bearer '||trim(pat)),
            ug_dispatch.http_header('User-Agent','Universo-Gryphon'),
            ug_dispatch.http_header('Accept','application/vnd.github+json')],
      'application/json',
      json_build_object('ref','main','inputs',json_build_object('rodada',minute_tag))::text
    )::ug_dispatch.http_request);
  exception when others then
    raise exception 'Falha na chamada do agendamento do portal';
  end;
  if code is null or code not between 200 and 299 then
    raise exception 'GitHub recusou o agendamento do portal (HTTP %)', code;
  end if;
end $function$;
revoke all on function ug_dispatch.refresh_portal() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION ug_dispatch.refresh_preview()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;
revoke all on function ug_dispatch.refresh_preview() from public, anon, authenticated, service_role;

-- UG-021. Comparar e gravar na mesma transação, sem enviar o texto na URL.
create or replace function public.ug_update_work(work_id text, expected jsonb, changes jsonb)
returns jsonb language plpgsql security invoker set search_path = ''
as $function$
declare
  item public.works;
  current_data jsonb;
  allowed text[]:=array['kind','title','creator','cover','link','editions','rating',
    'description','published','collected','genres','reference_cover','recommended',
    'watched','watch_status','personal_note','personal_mark','services','watch_url','services_date'];
begin
  if private.is_library_owner(auth.uid()) is not true then
    raise exception 'Acesso restrito' using errcode='42501';
  end if;
  if jsonb_typeof(expected) is distinct from 'object' or jsonb_typeof(changes) is distinct from 'object'
     or changes - allowed <> '{}'::jsonb
     or exists(select from jsonb_object_keys(changes) k where not (expected ? k)) then
    raise exception 'Confira os campos da ficha';
  end if;
  select * into item from public.works where id=work_id for update;
  if not found then return jsonb_build_object('ok',false); end if;
  current_data:=to_jsonb(item);
  -- A mesma gravação já confirmada pode ser repetida se a resposta se perdeu.
  if exists(select from jsonb_each(changes) c where current_data->c.key is distinct from c.value) then
    if exists(select from jsonb_each(expected) e where current_data->e.key is distinct from e.value) then
      return jsonb_build_object('ok',false);
    end if;
    item:=jsonb_populate_record(item,changes);
    update public.works set
      kind=item.kind,title=item.title,creator=item.creator,cover=item.cover,link=item.link,
      editions=item.editions,rating=item.rating,description=item.description,published=item.published,
      collected=item.collected,genres=item.genres,reference_cover=item.reference_cover,
      recommended=item.recommended,watched=item.watched,watch_status=item.watch_status,
      personal_note=item.personal_note,personal_mark=item.personal_mark,
      services=item.services,watch_url=item.watch_url,services_date=item.services_date
    where id=work_id;
    if not found then return jsonb_build_object('ok',false); end if;
  end if;
  return jsonb_build_object('ok',true,'published',item.published);
end
$function$;
revoke all on function public.ug_update_work(text,jsonb,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_update_work(text,jsonb,jsonb) to authenticated;

create or replace function public.ug_discard_work(work_id text, expected jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if private.is_library_owner(auth.uid()) is not true then raise exception 'Acesso restrito'; end if;
 delete from public.works w where w.id=work_id and not w.published and to_jsonb(w)=expected;
 return found;
end $$;
revoke all on function public.ug_discard_work(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_discard_work(text,jsonb) to authenticated;

-- ug171 · Só contam escolhas explícitas. Nunca usar a data de publicação da matéria.
create or replace function private.ug_cover_sync(area text) returns void
language plpgsql set search_path = '' as $$
declare
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  ids text[];
begin
  if area='mira' then
    select array_agg(x->>'id') into ids from public.ug_mira m, jsonb_array_elements(m.escolhas) x
      where x->>'id' is not null;
  elsif area='video' then
    select array_agg(url) into ids from public.ug_editorial_links where video and slot is not null;
  elsif area='news' then
    select array_agg(url) into ids from public.pinned_news;
  else raise exception 'Área desconhecida'; end if;
  delete from private.ug_cover_age where section=area and not (item=any(coalesce(ids,'{}'::text[])));
  insert into private.ug_cover_age(section,item,started)
    select area,k,coalesce((n.pinned_at at time zone 'America/Sao_Paulo')::date,today)
    from unnest(ids) k left join public.pinned_news n on area='news' and n.url=k
    on conflict(section,item) do nothing;
end $$;
revoke all on function private.ug_cover_sync(text) from public, anon, authenticated, service_role;

create or replace function private.ug_cover_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.ug_cover_sync(tg_argv[0]);
  return null;
end $$;
revoke all on function private.ug_cover_change() from public, anon, authenticated, service_role;

create or replace function private.ug_cover_dates() returns table(section text,item text,started date)
language sql stable security definer set search_path = '' as $$
  select a.section,a.item,a.started from private.ug_cover_age a
    where (select private.is_library_owner(auth.uid())) is true
$$;
revoke all on function private.ug_cover_dates() from public, anon, authenticated, service_role;
grant execute on function private.ug_cover_dates() to authenticated;

create or replace function public.ug_cover_dates() returns table(section text,item text,started date)
language sql stable security invoker set search_path = '' as $$
  select * from private.ug_cover_dates()
$$;
revoke all on function public.ug_cover_dates() from public, anon, authenticated, service_role;
grant execute on function public.ug_cover_dates() to authenticated;

-- Reserva atômica. A confirmação de um lote antigo nunca alcança uma nova fixação.
create or replace function public.ug_cover_due(ticket uuid, series jsonb default '{}'::jsonb)
returns table(section text,title text,days integer)
language sql security definer set search_path = '' as $$
  with due as (
    select a.section,a.item,
      case a.section when 'news' then coalesce(n.annotation->>'headline',n.title)
        when 'video' then coalesce(v.annotation->>'headline',v.title)
        else coalesce(w.title,case when a.item like 'series:%' then series->>a.item end) end as title,
      (now() at time zone 'America/Sao_Paulo')::date-a.started as days
    from private.ug_cover_age a
    left join public.pinned_news n on a.section='news' and n.url=a.item
    left join public.ug_editorial_links v on a.section='video' and v.video and v.slot is not null and v.url=a.item
    left join public.ug_linkable w on a.section='mira' and w.id=a.item
    where a.notified_at is null and a.batch is null and ticket is not null
  )
  update private.ug_cover_age a set batch=ticket from due d
    where a.section=d.section and a.item=d.item and a.batch is null and a.notified_at is null
      and d.days>=11 and d.title is not null
    returning a.section,d.title,d.days
$$;
revoke all on function public.ug_cover_due(uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ug_cover_due(uuid,jsonb) to service_role;

create or replace function public.ug_cover_finish(ticket uuid,accepted boolean) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update private.ug_cover_age set batch=null,notified_at=case when accepted then now() end
      where batch=ticket and accepted is not null returning 1
  ) select exists(select from done)
$$;
revoke all on function public.ug_cover_finish(uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.ug_cover_finish(uuid,boolean) to service_role;

commit;

-- UG-055. A lista nunca devolve o JSON editorial. As imagens são pedidas à parte.
create or replace function public.ug_instagram_archive(covers text[] default null)
returns table(url text, title text, subtitle text, series text, published date, related jsonb, thumb text)
language sql stable security definer set search_path='' as $fn$
 with eligible as materialized (
   select distinct on (split_part(e.link,'/',5)) e.link, e.updated,
     d.content->>'headline' as headline, d.content->>'subtitle' as subtitle,
     case when d.content ? 'rankingVersion' then 'Rankings' else coalesce(nullif(d.content->>'kind',''),'Especiais') end as kind,
     coalesce(e.archive->'works',jsonb_build_array(d.content->>'workId')) as ids,
     case when covers is not null then e.archive->>'thumb' end as photo
   from public.ug_envios e join public.ug_divulgacao d on d.id=e.post and d.revision=e.revision
   where e.state='sent' and d.status='approved' and d.approved_at is not null
     and coalesce(d.content->>'storyOnly','false')='false'
     and e.link ~ '^https://www[.]instagram[.]com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$'
     and (covers is null or (cardinality(covers)<=24 and split_part(e.link,'/',5) in
          (select split_part(url,'/',5) from unnest(covers) c(url))))
   order by split_part(e.link,'/',5),e.updated desc,e.post
 ), links as (
   select a.link,jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'creator',w.creator) order by k.pos) as entries
   from eligible a cross join lateral jsonb_array_elements_text(a.ids) with ordinality k(id,pos)
   join public.ug_linkable w on w.id=k.id where covers is null group by a.link
 )
 select a.link,a.headline,a.subtitle,a.kind,(a.updated at time zone 'America/Sao_Paulo')::date,
        coalesce(l.entries,'[]'::jsonb),a.photo
 from eligible a left join links l on l.link=a.link
 where covers is null or (cardinality(covers)<=24 and a.link=any(covers)) order by a.updated desc,a.link
$fn$;
revoke all on function public.ug_instagram_archive(text[]) from public, anon, authenticated, service_role;
grant execute on function public.ug_instagram_archive(text[]) to anon, authenticated;

-- A revisão editorial e os recibos não são regravados ao corrigir vínculos.
create or replace function public.ug_index_instagram(item text, rev integer, previous integer,
  permalink text, ids text[], photo text default null, attempt timestamptz default null)
returns integer language plpgsql security definer set search_path='' as $fn$
declare job public.ug_envios%rowtype; next_version integer;
  c jsonb; scenes text[]; entries integer;
  cover_only boolean:=ids is null; without_photo boolean:=coalesce(photo='',false);
begin
 if not coalesce(private.is_library_owner(auth.uid()),false) then raise exception 'Acesso restrito'; end if;
 select * into job from public.ug_envios where post=item and revision=rev for update;
 if not found or job.state not in ('sent','queued','running','sending')
    or not exists(select from public.ug_divulgacao d where d.id=item and d.status='approved'
       and d.revision=rev and d.approved_at is not null and coalesce(d.content->>'storyOnly','false')='false')
    or attempt is distinct from job.due
    or previous is distinct from coalesce((job.archive->>'version')::integer,0)
    then raise exception 'Registro alterado. Reabra a pauta.'; end if;
 if permalink is not null and (job.state<>'sent' or permalink !~ '^https://www[.]instagram[.]com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$')
    then raise exception 'Confira o endereço da publicação.'; end if;
 if permalink is not null then
   perform pg_advisory_xact_lock(hashtext(split_part(permalink,'/',5)));
   if exists(select from public.ug_envios where post<>item and state='sent'
             and split_part(link,'/',5)=split_part(permalink,'/',5))
     then raise exception 'Este post já está no histórico.' using errcode='23505'; end if;
 end if;
 -- A retirada de uma obra oculta o vínculo público. Permitir preservá-lo, nunca criá-lo oculto.
 -- Sem lista, alterar só a imagem e preservar até uma escolha explícita de zero obras.
 if cover_only then
   if job.state<>'sent' or permalink is not null or photo is null then raise exception 'Confira a miniatura.'; end if;
   select array(select jsonb_array_elements_text(job.archive->'works')) into ids;
 end if;
 if without_photo then
   if not cover_only or job.archive->>'thumb' is not null then raise exception 'A publicação já tem miniatura.'; end if;
   photo:=null;
 elsif not cover_only and job.archive->>'noThumb'='true' then
   -- Uma aba antiga pode reenviar a capa ao salvar as fichas. Só Atualizar miniatura revoga a dispensa.
   photo:=null;
 end if;
 if cardinality(ids)>60 or coalesce(array_ndims(ids),1)<>1
    or cardinality(ids)<>(select count(distinct id) from unnest(ids) t(id))
    or exists(select from unnest(ids) t(id) where not exists(select from public.ug_linkable w where w.id=t.id)
       and not coalesce(job.archive->'works' ? t.id,false)
       and not exists(select from public.ug_divulgacao d where d.id=item and d.content->>'workId'=t.id
         and (previous=0 or job.archive->'works' is null or job.archive->>'reviewWorks'='true')))
    then raise exception 'Há uma ficha indisponível entre as novas escolhas. Reabra a pauta e confira os vínculos.'; end if;
 -- Corrigir referências continua permitido se a foto de origem já não for pública.
 if photo is not null then
   select content into c from public.ug_divulgacao where id=item;
   -- Mesma precedência de paint. A foto própria também pode vir do Contraponto.
   if nullif(c#>>'{albumCover,scene}','') is not null then
     scenes:=array[c#>>'{albumCover,scene}'];
   elsif c->>'montage'='true' then
     select array_agg(card->>'scene') into scenes from jsonb_array_elements(c->'items') card;
   elsif c->'rankingVersion' not in ('null','false','0','""') then
     if c->>'layout'='custom' and nullif(c->>'coverPhoto','') is not null then
       scenes:=array[c->>'coverPhoto'];
     else
       -- A abertura usa as primeiras N imagens, sem contar a pergunta final.
       select array_agg(card->>'scene' order by n),count(*) filter(where card->>'question' is distinct from 'true')
         into scenes,entries from jsonb_array_elements(c->'items') with ordinality p(card,n);
       scenes:=scenes[1:entries];
       if c->>'layout'='single' and coalesce(c->>'single','0') ~ '^[0-9]{1,2}$' then
         scenes:=array[scenes[least(entries,1+coalesce((c->>'single')::int,0))]];
       end if;
     end if;
   elsif not (c ? 'extraId') then
     select array[card->>'scene'] into scenes from jsonb_array_elements(c->'items') with ordinality p(card,n)
       where nullif(card->>'scene','') is not null order by n limit 1;
   end if;
   if (c ? 'extraId' and not exists(
       select from public.ug_extra x where x.id::text=c->>'extraId' and x.published_at is not null
         and x.updated_at=(c->>'extraStamp')::timestamptz and c->>'extraStale' is distinct from 'true'
     )) or exists(
       select from unnest(scenes) scene where scene like 'cp:%' and not exists(
         select from public.cp_articles a where a.id=split_part(scene,':',2) and a.status='published')
     ) then raise exception 'A imagem original mudou ou saiu do ar. Mantenha a miniatura anterior.'; end if;
 end if;
 if photo is not null and (length(photo)>110000 or photo !~ '^/9j/[A-Za-z0-9+/]+=*$')
    then raise exception 'Confira a miniatura.'; end if;
 next_version:=previous+1;
 update public.ug_envios set link=coalesce(permalink,link),
   archive=jsonb_strip_nulls(jsonb_build_object(
     'version',next_version,
     'works',case when cover_only then archive->'works' else to_jsonb(ids) end,
     'reviewWorks',case when cover_only and (previous=0 or archive->>'reviewWorks'='true') then true end,
     'noThumb',case when without_photo or (photo is null and archive->>'noThumb'='true') then true end,
     'thumb',coalesce(photo,archive->>'thumb')))
 where post=item;
 return next_version;
end $fn$;
revoke all on function public.ug_index_instagram(text,integer,integer,text,text[],text,timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.ug_index_instagram(text,integer,integer,text,text[],text,timestamptz) to authenticated;

create or replace function public.ug_resolver_envio(item text, rev integer, attempt timestamptz,
  published boolean, permalink text default null)
returns text language plpgsql security definer set search_path='' as $fn$
declare job public.ug_envios%rowtype;
begin
 if not coalesce(private.is_library_owner(auth.uid()),false) then raise exception 'Acesso restrito'; end if;
 select * into job from public.ug_envios where post=item for update;
 if not found or job.state<>'uncertain' or job.manual or job.revision is distinct from rev
    or job.due is distinct from attempt or published is null or not exists(
      select from public.ug_divulgacao d where d.id=item and d.revision=rev and d.status='approved'
      and d.approved_at is not null and coalesce(d.content->>'storyOnly','false')='false')
    then raise exception 'Registro alterado. Reabra a pauta.'; end if;
 if cardinality(job.files)<>0 then raise exception 'A limpeza das artes ficou pendente. Confira o histórico.'; end if;
 if published then
   if permalink is null or permalink !~ '^https://www[.]instagram[.]com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$'
     then raise exception 'Cole o link do post.'; end if;
   perform pg_advisory_xact_lock(hashtext(split_part(permalink,'/',5)));
   if exists(select from public.ug_envios where post<>item and state='sent'
             and split_part(link,'/',5)=split_part(permalink,'/',5))
     then raise exception 'Este post já está no histórico.' using errcode='23505'; end if;
   update public.ug_envios set state='sent',link=permalink,updated=job.due,
     result='Publicação conferida por você no Instagram.' where post=item;
   return 'sent';
 end if;
 if job.updated>now()-interval '10 minutes' then raise exception 'Aguarde dez minutos e confira o Instagram de novo.'; end if;
 update public.ug_envios set state='canceled',link=null,updated=now(),
   result='Você conferiu que o post não foi publicado.' where post=item;
 -- O Extra pode ter mudado enquanto a confirmação estava pendente.
 update public.ug_divulgacao d set content=content||'{"extraStale":true}'::jsonb,status='draft'
   where d.id=item and d.content ? 'extraId' and not exists(
     select from public.ug_extra x where x.id::text=d.content->>'extraId' and x.published_at is not null
       and x.updated_at=(d.content->>'extraStamp')::timestamptz);
 return 'canceled';
end $fn$;
revoke all on function public.ug_resolver_envio(text,integer,timestamptz,boolean,text) from public, anon, authenticated, service_role;
grant execute on function public.ug_resolver_envio(text,integer,timestamptz,boolean,text) to authenticated;
