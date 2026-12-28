-- Universo Gryphon · estrutura de 23/12/2026 · somente em uma instalação vazia.
begin;
set local search_path=public,pg_catalog;
-- Instalação deliberadamente inativa. Ativar somente depois de revisar os destinos.
select cron.alter_job(cron.schedule('contraponto-avisos','*/15 * * * *',$job$select private.cp_monitor()$job$),active:=false);
select cron.alter_job(cron.schedule('contraponto-instagram-semanal','0 12 * * 1',$job$select private.cp_import_checked()$job$),active:=false);
select cron.alter_job(cron.schedule('contraponto-resumo-semanal','30 12 * * 1',$job$select private.cp_ping('weekly')$job$),active:=false);
select cron.alter_job(cron.schedule('cp-ig-acesso','0 11,18 * * *',$job$select private.cp_verificar_acesso()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-cards-queue','* * * * *',$job$select ug_dispatch.refresh_cards()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-conexoes-catalogo','*/2 * * * *',$job$select private.ug_scan_catalog()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-conexoes-semanal','0 6 * * 1',$job$select private.ug_begin_scan()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-ig-acesso','0 12,18 * * *',$job$select private.ug_verificar_acesso()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-instagram','* * * * *',$job$select private.ug_clock()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-letter-expiry','17 4 * * *',$job$
 delete from private.contact_quota where expires_at<=now();
 delete from private.ug_letter_members where confirmed is null and requested<now()-interval '48 hours';
 delete from private.ug_letter_usage where stamp<now()-interval '24 hours';
 delete from private.ug_letter_receipts where week+7<=current_date-90;
$job$),active:=false);
select cron.alter_job(cron.schedule('ug-monitor','36 * * * *',$job$select private.ug_monitor()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-pauta','0 13 * * 1,4',$job$select private.ug_nova_pauta()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-portal','12,42 * * * *',$job$select ug_dispatch.refresh_portal()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-precos','17 * * * *',$job$select private.ug_check_prices()$job$),active:=false);
select cron.alter_job(cron.schedule('ug-preview-queue','* * * * *',$job$select ug_dispatch.refresh_preview()$job$),active:=false);

commit;
