begin;
set local plpgsql.check_asserts=on;
delete from public.pinned_news;
delete from public.ug_editorial_links;
delete from public.ug_mira;
insert into public.works(id,title,kind,published) values('conto171','Conto','Livro',true);
insert into public.ug_mira(id,escolhas) values(1,'[{"id":"conto171"},{"id":"game:teste"}]');
insert into public.ug_editorial_links(url,title,source,area,video,slot,date)
values ('https://teste.invalid/v','Vídeo','Teste','Games',true,1,now()-interval '5 years');
insert into public.pinned_news(url,title,source,date,pinned_at) values('https://teste.invalid/n','Notícia','Fonte',now()-interval '3 years',now()-interval '11 days');
set constraints all immediate;
do $$begin
 assert (select count(*) from private.ug_cover_age)=4;
 assert (select count(*) from private.ug_cover_age where started=(now() at time zone 'America/Sao_Paulo')::date)=3;
 assert not has_function_privilege('anon','public.ug_cover_dates()','execute');
 assert not has_function_privilege('authenticated','public.ug_cover_due(uuid,jsonb)','execute');
 assert not (select prosecdef from pg_proc where oid='public.ug_cover_dates()'::regprocedure);
 assert not has_column_privilege('authenticated','private.ug_cover_age','batch','select');
 assert not has_table_privilege('authenticated','private.ug_cover_age','select');
end$$;
set local role authenticated;
set local test.uid='00000000-0000-0000-0000-000000000001';
do $$begin assert (select count(*) from public.ug_cover_dates())=4; end$$;
set local test.uid='00000000-0000-0000-0000-000000000099';
do $$begin
 assert not exists(select from public.ug_cover_dates());
 assert not exists(select item from private.ug_cover_age);
end$$;
reset role;
update private.ug_cover_age set started=(now() at time zone 'America/Sao_Paulo')::date-10 where section='mira';
update private.ug_cover_age set started=(now() at time zone 'America/Sao_Paulo')::date-12 where section='video';
set constraints all deferred;
update ug_editorial_links set slot=null;
update ug_editorial_links set slot=2,annotation='{"headline":"Nova chamada"}';
update ug_mira set escolhas='[{"id":"game:teste"},{"id":"conto171","phrase":"Edição"}]';
set constraints all immediate;
set local role service_role;
do $$declare t uuid:=gen_random_uuid(); items jsonb;
begin
 select jsonb_agg(to_jsonb(x)) into items from public.ug_cover_due(t) x;
 assert jsonb_array_length(items)=2 and items @> '[{"title":"Notícia","days":11},{"title":"Nova chamada","days":12}]',items::text;
 assert not exists(select from public.ug_cover_due(gen_random_uuid()));
 assert public.ug_cover_finish(t,false);
 assert (select count(*) from public.ug_cover_due(t))=2;
 assert public.ug_cover_finish(t,true);
 assert not exists(select from public.ug_cover_due(gen_random_uuid()));
end$$;
reset role;
do $$begin
 assert (select bool_and(started=(now() at time zone 'America/Sao_Paulo')::date-10) from private.ug_cover_age where section='mira');
end$$;
update private.ug_cover_age set started=started-1 where section='mira';
do $$begin assert exists(select from ug_cover_due(gen_random_uuid()) where title='Conto' and days=11); end$$;
update ug_mira set escolhas='[]';
update ug_editorial_links set slot=null;
delete from pinned_news;
do $$begin assert not exists(select from private.ug_cover_age); end$$;
update ug_editorial_links set slot=1;
update ug_mira set escolhas='[{"id":"conto171"}]';
do $$begin
 assert (select count(*) from private.ug_cover_age where batch is null and notified_at is null and started=(now() at time zone 'America/Sao_Paulo')::date)=2;
 assert not exists(select from ug_cover_due(gen_random_uuid()));
end$$;
update ug_mira set escolhas='[{"id":"series:hq teste"}]';
update private.ug_cover_age set started=started-11;
do $$begin
 assert not exists(select from ug_cover_due(gen_random_uuid()) where section='mira');
 assert exists(select from ug_cover_due(gen_random_uuid(),'{"series:hq teste":"Teste"}') where title='Teste');
end$$;
rollback;
