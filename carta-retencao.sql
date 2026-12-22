select cron.schedule('ug-letter-expiry','17 4 * * *',$task$
 delete from private.ug_letter_members where confirmed is null and requested<now()-interval '48 hours';
 delete from private.ug_letter_usage where stamp<now()-interval '24 hours';
 delete from private.ug_letter_receipts where week+7<=current_date-90;
$task$);
