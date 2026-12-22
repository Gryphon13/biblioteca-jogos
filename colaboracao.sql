-- O convite destina-se exclusivamente ao @fabiosouza.psi. O aceite é conferido pelo dono.
alter table public.ug_envios
  add column collaboration text not null default 'solo'
    check (collaboration in ('solo','pending','confirmed')),
  add column manual boolean not null default false;
grant select(collaboration,manual) on public.ug_envios to authenticated;
update public.ug_envios set manual=true where state='sent' and result like 'Publicação manual%';

-- A gravação da escolha e o bloqueio da pauta ocorrem na mesma transação.
create function public.ug_feed_manual(p text,v int,permalink text,collab text)
returns int language plpgsql security invoker set search_path='' as $$
declare rev int;
begin
  rev:=public.ug_publicado_no_app(p,v,permalink);
  if rev is null then return null; end if;
  update public.ug_envios set manual=true,collaboration=collab
    where post=p and revision=rev and state='sent';
  if not found then raise exception 'Registro indisponível'; end if;
  return rev;
end $$;
create function public.ug_feed_queue(p text,v int,d timestamptz,f text[],invite boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  if not public.ug_agendar(p,v,d,f) then return false; end if;
  update public.ug_envios set manual=false,collaboration=case when invite then 'pending' else 'solo' end
    where post=p and revision=v and state='queued';
  if not found then raise exception 'Agendamento indisponível'; end if;
  return true;
end $$;
revoke all on function public.ug_feed_manual(text,int,text,text),public.ug_feed_queue(text,int,timestamptz,text[],boolean) from public,anon,authenticated;
grant execute on function public.ug_feed_manual(text,int,text,text),public.ug_feed_queue(text,int,timestamptz,text[],boolean) to service_role;

-- Apenas envios concluídos, no dia do envio ou registro, sem alterar a data ao confirmar.
create function public.ug_feed_report(days int)
returns table(headline text,manual boolean,collaboration text,day date)
language sql stable security invoker set search_path='' as $$
  select d.content->>'headline',e.manual,e.collaboration,(e.updated at time zone 'America/Sao_Paulo')::date
  from public.ug_envios e join public.ug_divulgacao d on e.post=d.id
  where e.state='sent' and days in (1,7,21,30,90)
    and (e.updated at time zone 'America/Sao_Paulo')::date between (now() at time zone 'America/Sao_Paulo')::date-days+1 and (now() at time zone 'America/Sao_Paulo')::date
  order by e.updated desc
$$;
revoke all on function public.ug_feed_report(int) from public,anon;
grant execute on function public.ug_feed_report(int) to authenticated;
