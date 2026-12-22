-- Inscrições independentes, sem importação de contas do site ou do Substack.
create table private.ug_letter_members(
 id uuid primary key default gen_random_uuid(), subscriber_ref text unique not null,
 contact_id bigint unique check(contact_id>0),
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
alter table private.ug_letter_issues add column if not exists layout jsonb;
alter table private.ug_letter_issues add column if not exists sent_count int not null default 0;
create table if not exists private.ug_letter_history(
 week date references private.ug_letter_issues, version uuid primary key, saved timestamptz not null default now(),
 subject text not null, body text not null, layout jsonb
);
alter table private.ug_letter_history enable row level security;
revoke all on private.ug_letter_history from public,anon,authenticated;
grant select,insert,delete on private.ug_letter_history to service_role;
alter table private.ug_letter_members add constraint ug_letter_ref_only check(subscriber_ref ~ '^[0-9a-f]{64}$' and (confirmed is null or contact_id is not null));
create or replace function public.ug_letter_op(op text, args jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 w date:=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date;
 edition private.ug_letter_issues%rowtype;
 member_row private.ug_letter_members%rowtype;
 n int; available int; ids jsonb;
begin
 if op='archive' then
   return jsonb_build_object('issues',coalesce((select jsonb_agg(jsonb_build_object('week',week,'subject',subject,'approved',approved) order by approved desc)
     from private.ug_letter_issues where approved is not null and sent_count>0),'[]'),
     'issue',(select jsonb_build_object('subject',subject,'body',body,'layout',layout) from private.ug_letter_issues
       where week=(args->>'week')::date and approved is not null and sent_count>0));
 end if;
 if op in ('review','save','send','resume','proof') and args->>'week' is not null then
   if (args->>'week')::date between w and w+6 or exists(select from private.ug_letter_issues where week=(args->>'week')::date) then
     w:=(args->>'week')::date;
   else return '{"changed":true}'; end if;
 end if;
 perform pg_advisory_xact_lock(732491015);
 delete from private.ug_letter_usage where stamp<now()-interval '24 hours';
 delete from private.ug_letter_members where confirmed is null and requested<now()-interval '48 hours';
 if op='pending' then
   return jsonb_build_object('ok',exists(select from private.ug_letter_members where token=(args->>'token')::uuid and confirmed is null and subscriber_ref=args->>'ref'));
 elsif op='cancel_lookup' then
   return jsonb_build_object('contact',(select contact_id from private.ug_letter_members where cancel_key=(args->>'token')::uuid));
 elsif op='confirmation_failed' then
   update private.ug_letter_members set token=null where token=(args->>'token')::uuid and confirmed is null;
   return '{}'::jsonb;
 elsif op='confirm' then
   update private.ug_letter_members set confirmed=now(),token=null,contact_id=(args->>'contact')::bigint where token=(args->>'token')::uuid and confirmed is null and subscriber_ref=args->>'ref' and (args->>'contact')::bigint>0;
   return jsonb_build_object('ok',found);
 elsif op='cancel' then
   delete from private.ug_letter_members where cancel_key=(args->>'token')::uuid;
   return jsonb_build_object('ok',true);
 elsif op='claim' then
   update private.ug_letter_receipts set state='started' where week=(args->>'week')::date and member=(args->>'id')::uuid and state='reserved';
   if not found then return '{}'::jsonb; end if;
   select * into member_row from private.ug_letter_members where id=(args->>'id')::uuid and confirmed is not null;
   return jsonb_build_object('claimed',true,'contact',member_row.contact_id,'ref',member_row.subscriber_ref,'cancel',member_row.cancel_key);
 elsif op='release' then
   update private.ug_letter_receipts set state='reserved' where week=(args->>'week')::date and member=(args->>'id')::uuid and state='started';
   return '{}'::jsonb;
 elsif op='finish' then
   update private.ug_letter_receipts set state=args->>'state' where week=(args->>'week')::date and member=(args->>'id')::uuid and state='started';
   if found and args->>'state'='accepted' then
     update private.ug_letter_issues set sent_count=sent_count+1 where week=(args->>'week')::date;
   end if;
   return '{}'::jsonb;
 end if;
 -- Limite móvel próprio e margem para os outros envios transacionais da conta.
 select greatest(0,least(240-coalesce(sum(quantity),0),coalesce((args->>'credits')::int,0)-40)) into available from private.ug_letter_usage;
 if op='subscribe' then
   if available<1 then return '{"blocked":true}'; end if;
   if length(coalesce(args->>'net',''))<16 or
     (select count(*) from private.ug_letter_usage where network=args->>'net' and stamp>now()-interval '1 hour')>=12 or
     (select count(*) from private.ug_letter_usage where network is not null)>=60 then return '{"limited":true}'::jsonb; end if;
   if coalesce(args->>'ref','') !~ '^[0-9a-f]{64}$' then return '{"blocked":true}'; end if;
   insert into private.ug_letter_members as m(subscriber_ref) values(args->>'ref')
     on conflict(subscriber_ref) do update set token=gen_random_uuid(),requested=now()
     where m.confirmed is null and (m.token is null or m.requested<now()-interval '1 hour') returning * into member_row;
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
 if op='proof' then
   if edition.version is null or edition.version is distinct from (args->>'version')::uuid or available<1
     or args->>'approval' is distinct from 'PROVA' or edition.approved is not null then return '{"blocked":true}'; end if;
   insert into private.ug_letter_usage(quantity) values(1);
   return to_jsonb(edition);
 elsif op='resume' then
   if (args->>'week')::date is distinct from w or edition.approved is null or edition.version is distinct from (args->>'version')::uuid
     or args->>'approval' is distinct from 'RETOMAR' or ids is null or (args->>'count')::int is distinct from jsonb_array_length(ids)
     or available<1 then return '{"blocked":true}'; end if;
   select jsonb_agg(member) into ids from (select member from private.ug_letter_receipts where week=w and state='reserved' order by member limit least(20,available)) r;
   insert into private.ug_letter_usage(quantity) values(jsonb_array_length(ids));
   return jsonb_build_object('ids',ids,'week',w,'subject',edition.subject,'body',edition.body,'layout',edition.layout);
 elsif op in ('save','send') then
   if (args->>'week')::date is distinct from w or edition.approved is not null or
     edition.version is distinct from (args->>'version')::uuid then return '{"changed":true}'; end if;
   if op='save' then
     if edition.version is not null then
       insert into private.ug_letter_history(week,version,subject,body,layout) values(w,edition.version,edition.subject,edition.body,edition.layout);
       delete from private.ug_letter_history where week=w and version in
         (select version from private.ug_letter_history where week=w order by saved desc offset 12);
     end if;
     insert into private.ug_letter_issues(week,subject,body,layout) values(w,trim(args->>'subject'),trim(args->>'body'),args->'layout')
       on conflict(week) do update set subject=excluded.subject,body=excluded.body,layout=excluded.layout,version=gen_random_uuid()
       returning * into edition;
   else
     if edition.version is null or args->>'approval' is distinct from 'ENVIAR' or (args->>'count')::int is distinct from n or n<1 or available<1 then return '{"blocked":true}'; end if;
     update private.ug_letter_issues set approved=now(),audience=n where week=w;
     insert into private.ug_letter_usage(quantity) values(least(n,available,20));
     insert into private.ug_letter_receipts(week,member) select w,id from private.ug_letter_members where confirmed is not null;
     select jsonb_agg(member) into ids from (select member from private.ug_letter_receipts where week=w order by member limit least(20,available)) r;
     return jsonb_build_object('ids',ids,'week',w,'subject',edition.subject,'body',edition.body,'layout',edition.layout);
   end if;
 elsif op<>'review' then raise exception 'Operação inválida'; end if;
 return jsonb_build_object('week',w,'count',n,'available',available,'issue',to_jsonb(edition),
   'reserved',coalesce(jsonb_array_length(ids),0),
   'resumeAvailable',available,'accepted',coalesce(edition.sent_count,0),
   'uncertain',(select count(*) from private.ug_letter_receipts where week=w and state in ('started','unknown')),
   'history',coalesce((select jsonb_agg(to_jsonb(h) order by saved desc) from private.ug_letter_history h where week=w),'[]'),
   'issues',coalesce((select jsonb_agg(jsonb_build_object('week',week,'subject',subject,'approved',approved,'accepted',sent_count,'audience',audience) order by week desc) from private.ug_letter_issues),'[]'));
end $$;

revoke all on function public.ug_letter_op(text,jsonb) from public,anon,authenticated;
grant execute on function public.ug_letter_op(text,jsonb) to service_role;
-- Remover cadastros não confirmados mesmo em semanas sem atividade.
select cron.schedule('ug-letter-expiry','17 4 * * *',$task$
 delete from private.ug_letter_members where confirmed is null and requested<now()-interval '48 hours';
 delete from private.ug_letter_usage where stamp<now()-interval '24 hours';
 delete from private.ug_letter_receipts where week+7<=current_date-90;
$task$);
