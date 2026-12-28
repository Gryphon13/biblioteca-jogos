-- Validação isolada numa base de teste, sem comunicação com a Brevo.
begin;
do $$ begin
 if has_function_privilege('anon','public.ug_letter_op(text,jsonb)','execute') or has_function_privilege('authenticated','public.ug_letter_op(text,jsonb)','execute') then raise exception 'RPC exposta'; end if;
end $$;
set local role service_role;
do $$
declare a jsonb:='{"ref":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","net":"0123456789abcdef","credits":299}';
 b jsonb; p jsonb; send_args jsonb; claim jsonb;
begin
 if exists(select 1 from private.ug_letter_members) then raise exception 'Use uma base de teste vazia'; end if;
 b:=public.ug_letter_op('subscribe',a);
 assert b?'token';
 assert public.ug_letter_op('subscribe',a)='{}';
 perform public.ug_letter_op('confirmation_failed',b);
 b:=public.ug_letter_op('subscribe',a);
 assert b?'token';
 insert into private.ug_letter_usage(network,quantity) select a->>'net',1 from generate_series(1,10);
 assert public.ug_letter_op('subscribe',a)->>'limited'='true';
 assert public.ug_letter_op('review',a)->>'count'='0';
 assert public.ug_letter_op('confirm',b||a||'{"contact":123}')->>'ok'='true';
 assert public.ug_letter_op('confirm',b||a||'{"contact":123}')->>'ok'='false';
 p:=public.ug_letter_op('review',a);
 p:=public.ug_letter_op('save',p||'{"subject":"A","body":"B"}');
 send_args:=(p-'credits')||jsonb_build_object('version',p#>>'{issue,version}','approval','ENVIAR');
 assert public.ug_letter_op('send',send_args)->>'blocked'='true';
 send_args:=send_args||a;
 assert public.ug_letter_op('send',send_args-'approval')->>'blocked'='true';
 assert public.ug_letter_op('send',send_args)->>'blocked'='true';
 insert into private.ug_letter_members(subscriber_ref,confirmed,contact_id)
 select lpad(i::text,64,'0'),now(),i from generate_series(1,8) i;
 assert public.ug_letter_op('send',send_args||'{"count":9}')->>'blocked'='true';
 insert into private.ug_letter_members(subscriber_ref,confirmed,contact_id) values(lpad('9',64,'0'),now(),9);
 send_args:=send_args||'{"count":10}';
 assert public.ug_letter_op('proof',send_args||jsonb_build_object('approval','PROVA','version',gen_random_uuid()))->>'blocked'='true';
 -- Com todos os demais requisitos válidos, só a versão vencida deve barrar o envio.
 assert public.ug_letter_op('send',send_args||jsonb_build_object('version',gen_random_uuid()))->>'changed'='true';
 p:=public.ug_letter_op('send',send_args);
 assert jsonb_array_length(p->'ids')=10;
 delete from private.ug_letter_receipts where member in(select id from private.ug_letter_members where contact_id<10);
 delete from private.ug_letter_members where contact_id<10;
 p:=p||jsonb_build_object('ids',(select jsonb_agg(member) from private.ug_letter_receipts));
 assert public.ug_letter_op('send',send_args)->>'changed'='true';
 assert public.ug_letter_op('resume',send_args)->>'blocked'='true';
 send_args:=send_args||'{"approval":"RETOMAR","count":1}';
 assert public.ug_letter_op('resume',send_args||jsonb_build_object('version',gen_random_uuid()))->>'blocked'='true';
 assert public.ug_letter_op('resume',send_args)->'ids'=p->'ids';
 claim:=jsonb_build_object('week',p->>'week','id',p#>>'{ids,0}');
 assert public.ug_letter_op('claim',claim)->>'ref'=a->>'ref';
 assert public.ug_letter_op('claim',claim)='{}';
 assert public.ug_letter_op('resume',send_args)->>'blocked'='true';
 perform public.ug_letter_op('finish',claim||'{"state":"accepted"}');
 assert public.ug_letter_op('resume',send_args)->>'blocked'='true';
 assert public.ug_letter_op('review',a)->>'accepted'='1';
 perform public.ug_letter_op('cancel',jsonb_build_object('token',b->>'cancel'));
 perform public.ug_letter_op('confirmation_failed',b);
 assert public.ug_letter_op('review',a)->>'count'='0';
end $$;
select 'ok' as carta;
rollback;
