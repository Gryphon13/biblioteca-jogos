begin;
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
 perform private.cp_ping('check');
exception when others then
 update private.cp_health set instagram_request=null,instagram_error=true where singleton;
 perform private.cp_ping('check');
end $function$;
revoke all on function private.cp_monitor() from public, anon, authenticated, service_role;

select cron.alter_job(jobid, schedule:='30 12 * * 1') from cron.job where jobname='contraponto-resumo-semanal';
select cron.alter_job(jobid, schedule:='0 13 * * 1,4') from cron.job where jobname='ug-pauta';
select cron.alter_job(jobid, schedule:='36 * * * *') from cron.job where jobname='ug-monitor';
-- Preservar os prazos privados e seus gatilhos. Suspender o acesso até a reaplicação.
revoke select(section,item,started) on private.ug_cover_age from authenticated;
revoke execute on function public.ug_cover_dates() from authenticated;
revoke execute on function public.ug_cover_due(uuid,jsonb), public.ug_cover_finish(uuid,boolean) from service_role;
commit;
