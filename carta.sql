-- Inscrições independentes, sem importação de contas do site ou do Substack.
create table private.ug_letter_members(
 id uuid primary key default gen_random_uuid(), email text unique not null check(length(email)<=254),
 token uuid unique default gen_random_uuid(), cancel_key uuid unique not null default gen_random_uuid(),
 requested timestamptz not null default now(), confirmed timestamptz
);
create table private.ug_letter_issues(
 week date primary key, version uuid not null default gen_random_uuid(),
 subject text not null check(length(subject) between 1 and 150 and subject !~ '[[:cntrl:]]'),
 body text not null check(length(body) between 1 and 16000), approved timestamptz, audience integer
);
create table private.ug_letter_receipts(
 week date references private.ug_letter_issues, member uuid not null,
 state text not null default 'reserved' check(state in ('reserved','started','accepted','unknown','skipped')),
 primary key(week,member)
);
create table private.ug_letter_usage(
 stamp timestamptz not null default now(), network text, quantity int not null check(quantity between 1 and 240)
);
alter table private.ug_letter_members enable row level security;
alter table private.ug_letter_issues enable row level security;
alter table private.ug_letter_receipts enable row level security;
alter table private.ug_letter_usage enable row level security;
revoke all on private.ug_letter_members,private.ug_letter_issues,private.ug_letter_receipts,private.ug_letter_usage from public,anon,authenticated;
grant select,insert,update,delete on private.ug_letter_members,private.ug_letter_issues,private.ug_letter_receipts,private.ug_letter_usage to service_role;

-- A função é chamada apenas pelo servidor. Não há consulta pública da lista.
create function public.ug_letter_op(op text, args jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 w date:=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date;
 edition private.ug_letter_issues%rowtype;
 member_row private.ug_letter_members%rowtype;
 n int; available int; ids jsonb;
begin
 perform pg_advisory_xact_lock(732491015);
 delete from private.ug_letter_usage where stamp<now()-interval '24 hours';
 delete from private.ug_letter_members where confirmed is null and requested<now()-interval '48 hours';
 if op='confirm' then
   update private.ug_letter_members set confirmed=now(),token=null where token=(args->>'token')::uuid and confirmed is null;
   return jsonb_build_object('ok',found);
 elsif op='cancel' then
   delete from private.ug_letter_members where cancel_key=(args->>'token')::uuid;
   return jsonb_build_object('ok',true);
 elsif op='claim' then
   update private.ug_letter_receipts set state='started' where week=(args->>'week')::date and member=(args->>'id')::uuid and state='reserved';
   if not found then return '{}'::jsonb; end if;
   select * into member_row from private.ug_letter_members where id=(args->>'id')::uuid and confirmed is not null;
   return jsonb_build_object('claimed',true,'email',member_row.email,'cancel',member_row.cancel_key);
 elsif op='finish' then
   update private.ug_letter_receipts set state=args->>'state' where week=(args->>'week')::date and member=(args->>'id')::uuid and state='started';
   return '{}'::jsonb;
 end if;
 -- Limite móvel próprio e margem para os outros envios transacionais da conta.
 select greatest(0,least(240-coalesce(sum(quantity),0),coalesce((args->>'credits')::int,0)-40)) into available from private.ug_letter_usage;
 if op='subscribe' then
   if available<1 then return '{"blocked":true}'; end if;
   if length(coalesce(args->>'net',''))<16 or
     (select count(*) from private.ug_letter_usage where network=args->>'net' and stamp>now()-interval '1 hour')>=3 or
     (select count(*) from private.ug_letter_usage where network is not null)>=60 then return '{}'::jsonb; end if;
   insert into private.ug_letter_members as m(email) values(args->>'email')
     on conflict(email) do update set token=gen_random_uuid(),requested=now()
     where m.confirmed is null and m.requested<now()-interval '1 hour' returning * into member_row;
   if not found then return '{}'::jsonb; end if;
   insert into private.ug_letter_usage(network,quantity) values(args->>'net',1);
   return jsonb_build_object('token',member_row.token,'cancel',member_row.cancel_key);
 end if;
 select count(*) into n from private.ug_letter_members where confirmed is not null;
 select * into edition from private.ug_letter_issues where week=w;
 -- Só reabre as reservas sem tentativa. Nunca reinicia uma entrega de resultado incerto.
 update private.ug_letter_receipts r set state='skipped'
   where week=w and state='reserved' and not exists(select from private.ug_letter_members m where m.id=r.member and confirmed is not null);
 select jsonb_agg(member order by member) into ids from private.ug_letter_receipts where week=w and state='reserved';
 if op='resume' then
   if (args->>'week')::date is distinct from w or edition.approved is null or edition.version is distinct from (args->>'version')::uuid
     or args->>'approval' is distinct from 'RETOMAR' or ids is null or (args->>'count')::int is distinct from jsonb_array_length(ids)
     or jsonb_array_length(ids)>least(coalesce((args->>'credits')::int,0)-40,
       available+case when edition.approved>now()-interval '24 hours' then edition.audience else 0 end)
     then return '{"blocked":true}'; end if;
   if edition.approved<=now()-interval '24 hours' then
     insert into private.ug_letter_usage(quantity) values(jsonb_array_length(ids));
   end if;
   return jsonb_build_object('ids',ids,'week',w,'subject',edition.subject,'body',edition.body);
 elsif op in ('save','send') then
   if (args->>'week')::date is distinct from w or edition.approved is not null or
     edition.version is distinct from (args->>'version')::uuid then return '{"changed":true}'; end if;
   if op='save' then
     insert into private.ug_letter_issues(week,subject,body) values(w,trim(args->>'subject'),trim(args->>'body'))
       on conflict(week) do update set subject=excluded.subject,body=excluded.body,version=gen_random_uuid()
       returning * into edition;
   else
     if edition.version is null or args->>'approval' is distinct from 'ENVIAR' or (args->>'count')::int is distinct from n or n<1 or n>available then return '{"blocked":true}'; end if;
     update private.ug_letter_issues set approved=now(),audience=n where week=w;
     insert into private.ug_letter_usage(quantity) values(n);
     insert into private.ug_letter_receipts(week,member) select w,id from private.ug_letter_members where confirmed is not null;
     select jsonb_agg(member) into ids from private.ug_letter_receipts where week=w;
     return jsonb_build_object('ids',ids,'week',w,'subject',edition.subject,'body',edition.body);
   end if;
 elsif op<>'review' then raise exception 'Operação inválida'; end if;
 return jsonb_build_object('week',w,'count',n,'available',available,'issue',to_jsonb(edition),
   'reserved',coalesce(jsonb_array_length(ids),0),
   'resumeAvailable',least(coalesce((args->>'credits')::int,0)-40,available+case when edition.approved>now()-interval '24 hours' then edition.audience else 0 end),
   'accepted',(select count(*) from private.ug_letter_receipts where week=w and state='accepted'));
end $$;
revoke all on function public.ug_letter_op(text,jsonb) from public,anon,authenticated;
grant execute on function public.ug_letter_op(text,jsonb) to service_role;
-- Remover cadastros não confirmados mesmo em semanas sem atividade.
select cron.schedule('ug-letter-expiry','17 4 * * *',$task$
 delete from private.ug_letter_members where confirmed is null and requested<now()-interval '48 hours';
 delete from private.ug_letter_usage where stamp<now()-interval '24 hours';
$task$);
