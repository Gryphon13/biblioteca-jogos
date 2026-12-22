-- As rotinas rodam como proprietário. Nenhuma política de acesso pelo navegador.
alter table private.cp_sync_ticket enable row level security;
alter table private.ug_scan_batch enable row level security;
alter table private.ug_scan_calibration enable row level security;
