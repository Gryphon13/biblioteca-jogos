-- Apenas o dono consulta o histórico. Inclusão e execução passam pela função de publicação.
create table public.ug_envios(
  post text primary key references public.ug_divulgacao(id),
  revision int not null,
  state text not null check(state in ('queued','running','sending','sent','failed','uncertain','canceled')),
  due timestamptz not null,
  updated timestamptz not null default now(),
  result text, link text, media_id text, container text,
  files text[] not null default '{}'
);
alter table public.ug_envios enable row level security;
revoke all on public.ug_envios from public,anon,authenticated;
grant select(post,revision,state,due,updated,result,link) on public.ug_envios to authenticated;
grant select,insert,update on public.ug_envios to service_role;
grant select on public.ug_divulgacao to service_role;
create policy "Somente curador" on public.ug_envios for select to authenticated
using((select private.is_library_owner(auth.uid())));

create function private.ug_proteger_agenda() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.ug_envios where post=old.id and state in ('queued','running','sending','uncertain','sent')) then
   raise exception 'Envio ativo ou concluído. Cancele o agendamento antes de editar.';
 end if;
 return new;
end $$;
revoke all on function private.ug_proteger_agenda() from public,anon,authenticated;
create trigger ug_proteger_agenda before update on public.ug_divulgacao for each row execute function private.ug_proteger_agenda();

create function public.ug_agendar(p text,v int,d timestamptz,f text[]) returns boolean
language plpgsql security invoker set search_path='' as $$
declare item public.ug_divulgacao%rowtype;
begin
 select * into item from public.ug_divulgacao where id=p and status='approved' and approved_at is not null and revision=v for update;
 if not found or cardinality(f) not between 1 and 6 then return false; end if;
 insert into public.ug_envios(post,revision,due,files,state) values(p,v,d,f,'queued')
 on conflict(post) do update set revision=v,due=d,files=f,state='queued',result=null,updated=now(),container=null
 where ug_envios.state in ('failed','canceled');
 return found;
end $$;
grant update(status) on public.ug_divulgacao to service_role;
revoke all on function public.ug_agendar(text,int,timestamptz,text[]) from public,anon,authenticated;
grant execute on function public.ug_agendar(text,int,timestamptz,text[]) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ug-posts','ug-posts',false,2097152,array['image/jpeg']);

select vault.create_secret(gen_random_uuid()::text||gen_random_uuid()::text,'ug_ig_worker');
create function public.ug_worker_ok(bearer text) returns boolean language sql security definer set search_path='' as $$
 select exists(select 1 from vault.decrypted_secrets where name='ug_ig_worker' and decrypted_secret=bearer)
$$;
revoke all on function public.ug_worker_ok(text) from public,anon,authenticated;
grant execute on function public.ug_worker_ok(text) to service_role;

create function private.ug_clock() returns void language plpgsql security invoker set search_path='' as $$
begin
 update public.ug_envios set state=case when state='sending' then 'uncertain' else 'failed' end,
 result='Execução interrompida. Confira o perfil antes de tentar novamente.',updated=now()
 where state in ('running','sending') and updated<now()-interval '10 minutes';
 if exists(select from public.ug_envios where state='queued' and due<=now()) then
   perform net.http_post(url:='https://yasqxdskeawmpexwwmjj.supabase.co/functions/v1/ug-instagram',
     headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',(select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
     body:='{"action":"run"}'::jsonb,timeout_milliseconds:=100000);
 end if;
end $$;
revoke all on function private.ug_clock() from public,anon,authenticated;
select cron.schedule('ug-instagram','* * * * *','select private.ug_clock()');
create function private.ug_nova_pauta() returns void language sql security invoker set search_path='' as $$
 select net.http_post(url:='https://yasqxdskeawmpexwwmjj.supabase.co/functions/v1/ug-instagram',
 headers:=jsonb_build_object('Content-Type','application/json','x-ug-cron',(select decrypted_secret from vault.decrypted_secrets where name='ug_ig_worker')),
 body:='{"action":"digest"}'::jsonb,timeout_milliseconds:=30000);
$$;
revoke all on function private.ug_nova_pauta() from public,anon,authenticated;
select cron.schedule('ug-pauta','0 13 * * 1,4','select private.ug_nova_pauta()');
