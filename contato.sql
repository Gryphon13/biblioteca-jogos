-- Contact form. Only short-lived rate counters, accessible by the server.
create table private.contact_quota(
  bucket text primary key,
  expires_at timestamptz not null,
  hits smallint not null
);
alter table private.contact_quota enable row level security;
revoke all on private.contact_quota from public,anon,authenticated;
grant select,insert,update,delete on private.contact_quota to service_role;
grant usage on schema private to service_role;
create function public.ug_contact_allow(sender_tag text, network_tag text) returns boolean
language plpgsql security invoker set search_path='' as $$
declare
  tags text[]:=array['total','sender-'||sender_tag,'network-'||network_tag];
  limits int[]:=array[40,3,8];
  windows interval[]:=array[interval '24 hours',interval '1 hour',interval '1 hour'];
  i int;
begin
  if sender_tag is null or sender_tag !~ '^[0-9a-f]{32}$' or network_tag is null or network_tag !~ '^[0-9a-f]{32}$' then return false; end if;
  perform pg_advisory_xact_lock(17404021);
  delete from private.contact_quota where expires_at<=now();
  for i in 1..3 loop
    if exists(select 1 from private.contact_quota where bucket=tags[i] and hits>=limits[i]) then return false; end if;
  end loop;
  for i in 1..3 loop
    insert into private.contact_quota values(tags[i],now()+windows[i],1)
    on conflict(bucket) do update set hits=private.contact_quota.hits+1;
  end loop;
  return true;
end $$;
revoke all on function public.ug_contact_allow(text,text) from public,anon,authenticated;
grant execute on function public.ug_contact_allow(text,text) to service_role;
