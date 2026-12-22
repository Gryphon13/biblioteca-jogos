-- Uma única resposta pública para todos os processos. Sem endereços nem dados do provedor.
create table private.ug_letter_health(
 singleton boolean primary key default true check(singleton),
 ready boolean, checked_at timestamptz, retry_at timestamptz, lease uuid, failed boolean not null default false
);
insert into private.ug_letter_health(singleton) values(true);
alter table private.ug_letter_health enable row level security;
revoke all on private.ug_letter_health from public,anon,authenticated;
grant select,update on private.ug_letter_health to service_role;

create function public.ug_letter_health(op text,args jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 h private.ug_letter_health%rowtype;
begin
 select * into strict h from private.ug_letter_health where singleton for update;
 if op='read' then
   if h.retry_at>now() then
     return jsonb_build_object('ready',case when h.failed then false else h.ready end,'pending',h.lease is not null);
   end if;
   update private.ug_letter_health set lease=gen_random_uuid(),retry_at=now()+interval '40 seconds'
     where singleton returning * into h;
   return jsonb_build_object('lease',h.lease,'ready',h.ready);
 end if;
 if op not in ('store','limited','failure') or h.lease is null or h.lease is distinct from (args->>'lease')::uuid then
   raise exception 'Consulta expirada';
 end if;
 if op='store' and jsonb_typeof(args->'ready')='boolean' then
   update private.ug_letter_health set ready=(args->>'ready')::boolean,checked_at=now(),
     retry_at=now()+interval '10 minutes',lease=null,failed=false where singleton returning * into h;
 else
   update private.ug_letter_health set lease=null,failed=(op='failure'),
     retry_at=now()+case when op='limited' then interval '10 minutes' else interval '1 minute' end
     where singleton returning * into h;
 end if;
 return jsonb_build_object('ready',h.ready);
end $$;
revoke all on function public.ug_letter_health(text,jsonb) from public,anon,authenticated;
grant execute on function public.ug_letter_health(text,jsonb) to service_role;
