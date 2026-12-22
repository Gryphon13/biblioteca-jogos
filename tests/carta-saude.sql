-- Executar apenas na base local de testes.
begin;
set local role service_role;
do $$
declare a jsonb; b jsonb;
begin
 assert not has_function_privilege('anon','public.ug_letter_health(text,jsonb)','execute');
 assert not has_function_privilege('authenticated','public.ug_letter_health(text,jsonb)','execute');
 a:=public.ug_letter_health('read','{}');
 assert a?'lease';
 assert public.ug_letter_health('read','{}')->>'pending'='true';
 perform public.ug_letter_health('store',a||'{"ready":true}');
 assert public.ug_letter_health('read','{}')->>'ready'='true';
 assert (select retry_at-checked_at=interval '10 minutes' from private.ug_letter_health);
 update private.ug_letter_health set retry_at=now()-interval '1 second';
 b:=public.ug_letter_health('read','{}');
 assert b?'lease' and b->>'ready'='true';
 perform public.ug_letter_health('limited',b);
 assert public.ug_letter_health('read','{}')->>'ready'='true';
 update private.ug_letter_health set retry_at=now()-interval '1 second';
 b:=public.ug_letter_health('read','{}');
 perform public.ug_letter_health('store',b||'{"ready":false}');
 assert public.ug_letter_health('read','{}')->>'ready'='false';
end $$;
rollback;
