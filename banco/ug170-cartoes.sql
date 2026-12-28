-- ug170 · após a ug168, grifo-nosso.sql e previas-encadeadas.sql.
-- Não altera dados editoriais nem executa o gerador nesta migração.
begin;
set local search_path=public,pg_catalog;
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

CREATE OR REPLACE TRIGGER ng_status AFTER UPDATE ON public.ug_divulgacao
 FOR EACH ROW WHEN (old.status IS DISTINCT FROM new.status AND
   (new.status IN ('approved','archived') OR old.status='approved') AND
   (old.content->>'storyOnly' IS DISTINCT FROM 'true' OR new.content->>'storyOnly' IS DISTINCT FROM 'true') AND
   old.content->>'extraId' IS NULL AND old.content->>'grifoId' IS NULL)
 EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_delete AFTER DELETE ON public.ug_divulgacao
 FOR EACH ROW WHEN (old.content->>'extraId' IS NULL AND old.content->>'grifoId' IS NULL
   AND old.content->>'storyOnly' IS DISTINCT FROM 'true')
 EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_watch AFTER INSERT ON public.ug_checks
 FOR EACH ROW EXECUTE FUNCTION ug_dispatch.watch_cards();
-- A retirada da última cópia e a restauração também mudam ug_linkable.
CREATE OR REPLACE TRIGGER ng_game_title AFTER UPDATE OF data ON public.game_cards
 FOR EACH ROW WHEN ((old.data->>'title') IS DISTINCT FROM (new.data->>'title')) EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_game_copy AFTER INSERT OR DELETE ON public.game_cards
 FOR EACH ROW EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_work_visibility AFTER UPDATE OF published ON public.works
 FOR EACH ROW WHEN (old.published IS DISTINCT FROM new.published) EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_work_delete AFTER DELETE ON public.works
 FOR EACH ROW WHEN (old.published) EXECUTE FUNCTION ug_dispatch.ask_cards();
commit;
