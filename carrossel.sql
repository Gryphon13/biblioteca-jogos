create or replace function public.ug_agendar(p text,v int,d timestamptz,f text[]) returns boolean
language plpgsql security invoker set search_path='' as $$
declare item public.ug_divulgacao%rowtype;
begin
 select * into item from public.ug_divulgacao where id=p and status='approved' and approved_at is not null and revision=v for update;
 if not found or f is null or cardinality(f) not between 1 and 20 then return false; end if;
 insert into public.ug_envios(post,revision,due,files,state) values(p,v,d,f,'queued')
 on conflict(post) do update set revision=v,due=d,files=f,state='queued',result=null,updated=now(),container=null
 where ug_envios.state in ('failed','canceled');
 return found;
end $$;
grant update(status) on public.ug_divulgacao to service_role;
revoke all on function public.ug_agendar(text,int,timestamptz,text[]) from public,anon,authenticated;
grant execute on function public.ug_agendar(text,int,timestamptz,text[]) to service_role;
