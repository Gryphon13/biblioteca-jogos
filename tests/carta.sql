-- Validação isolada numa base de teste, sem comunicação com a Brevo.
begin;
do $$ begin
 if has_function_privilege('anon','public.ug_letter_op(text,jsonb)','execute') or has_function_privilege('authenticated','public.ug_letter_op(text,jsonb)','execute') then raise exception 'RPC exposta'; end if;
end $$;
set local role service_role;
do $$
declare a jsonb:='{"email":"sample@example.invalid","net":"0123456789abcdef","credits":299}';
 b jsonb; p jsonb; send_args jsonb; claim jsonb;
begin
 if exists(select 1 from private.ug_letter_members) then raise exception 'Use uma base de teste vazia'; end if;
 b:=public.ug_letter_op('subscribe',a);
 assert b?'token';
 assert public.ug_letter_op('subscribe',a)='{}';
 assert public.ug_letter_op('review',a)->>'count'='0';
 assert public.ug_letter_op('confirm',b)->>'ok'='true';
 assert public.ug_letter_op('confirm',b)->>'ok'='false';
 p:=public.ug_letter_op('review',a);
 p:=public.ug_letter_op('save',p||'{"subject":"A","body":"B"}');
 send_args:=p||jsonb_build_object('version',p#>>'{issue,version}','approval','ENVIAR');
 assert public.ug_letter_op('send',send_args)->>'blocked'='true';
 send_args:=send_args||a;
 assert public.ug_letter_op('send',send_args-'approval')->>'blocked'='true';
 p:=public.ug_letter_op('send',send_args);
 assert jsonb_array_length(p->'ids')=1;
 assert public.ug_letter_op('send',send_args)->>'changed'='true';
 assert public.ug_letter_op('resume',send_args)->>'blocked'='true';
 send_args:=send_args||'{"approval":"RETOMAR"}';
 assert public.ug_letter_op('resume',send_args)->'ids'=p->'ids';
 claim:=jsonb_build_object('week',p->>'week','id',p#>>'{ids,0}');
 assert public.ug_letter_op('claim',claim)->>'email'=a->>'email';
 assert public.ug_letter_op('claim',claim)='{}';
 assert public.ug_letter_op('resume',send_args)->>'blocked'='true';
 perform public.ug_letter_op('finish',claim||'{"state":"accepted"}');
 assert public.ug_letter_op('resume',send_args)->>'blocked'='true';
 assert public.ug_letter_op('review',a)->>'accepted'='1';
 perform public.ug_letter_op('cancel',jsonb_build_object('token',b->>'cancel'));
 assert public.ug_letter_op('review',a)->>'count'='0';
end $$;
select 'ok' as carta;
rollback;
