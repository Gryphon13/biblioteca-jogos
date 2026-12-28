-- Retorno funcional à ug169. Conservar as proteções de privacidade de ng_auto
-- e ng_public_cards e as atualizações de visibilidade. Não tocar na fila existente.
begin;
set local search_path=public,pg_catalog;
CREATE OR REPLACE FUNCTION private.ng_prepare()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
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


drop trigger if exists ng_watch on public.ug_checks;
drop function if exists ug_dispatch.watch_cards();
CREATE OR REPLACE FUNCTION public.ug_feed_report(days integer)
 RETURNS TABLE(headline text, manual boolean, collaboration text, day date)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select d.content->>'headline',e.manual,e.collaboration,(e.updated at time zone 'America/Sao_Paulo')::date
  from public.ug_envios e join public.ug_divulgacao d on e.post=d.id
  where e.state='sent' and days in (1,7,21,30,90)
    and (e.updated at time zone 'America/Sao_Paulo')::date between (now() at time zone 'America/Sao_Paulo')::date-days+1 and (now() at time zone 'America/Sao_Paulo')::date
  order by e.updated desc
$function$;
revoke all on function public.ug_feed_report(days integer) from public, anon, authenticated, service_role;
grant execute on function public.ug_feed_report(days integer) to authenticated;
grant execute on function public.ug_feed_report(days integer) to service_role;

CREATE OR REPLACE TRIGGER ng_status AFTER UPDATE ON public.ug_divulgacao
 FOR EACH ROW WHEN (old.status IS DISTINCT FROM new.status AND
   (new.status IN ('approved','archived') OR old.status='approved') AND
   old.content->>'extraId' IS NULL AND old.content->>'grifoId' IS NULL)
 EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_delete AFTER DELETE ON public.ug_divulgacao
 FOR EACH ROW WHEN (old.content->>'extraId' IS NULL AND old.content->>'grifoId' IS NULL)
 EXECUTE FUNCTION ug_dispatch.ask_cards();
commit;
