-- Universo Gryphon: daily counters only. No visitor keys, URLs, IPs or account data.
create table private.ug_traffic (
  day date not null,
  metric text not null check (metric in ('page','origin','country')),
  bucket text not null check (length(bucket) between 1 and 24),
  hits bigint not null check (hits > 0),
  primary key(day,metric,bucket)
);
alter table private.ug_traffic enable row level security;
revoke all on private.ug_traffic from public,anon,authenticated;

-- This private writer has no read API. A missing source denotes a subsequent view.
create function private.ug_count(section_key text, first_source text)
returns void language plpgsql security definer set search_path='' as $$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  country text:=upper(hdr->>'cf-ipcountry');
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if (hdr->>'origin') is distinct from 'https://gryphon13.github.io'
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or section_key is null or section_key not in
      ('inicio','analises','favoritos','lancamentos','ofertas','games','biblioteca','colecoes','livros','mesa','sobre','escolhas','indica','comunidade','contraponto')
     or first_source not in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app')
     or (auth.uid() is not null and private.is_library_owner(auth.uid())) then return;
  end if;
  if country is null or country !~ '^[A-Z]{2}$' or country in ('XX','ZZ') then country:='??'; end if;
  insert into private.ug_traffic(day,metric,bucket,hits)
  select today,t.m,t.k,1 from (values
    ('page',section_key), ('origin',first_source),('country',country)
  ) as t(m,k) where t.m='page' or first_source is not null
  order by t.m,t.k
  on conflict(day,metric,bucket) do update set hits=private.ug_traffic.hits+1;
end $$;
create function public.ug_count(section_key text, first_source text default null)
returns void language sql security invoker set search_path='' as $$
  select private.ug_count(section_key, first_source);
$$;
create function private.ug_report(days int)
returns table(metric text,bucket text,hits bigint)
language plpgsql stable security definer set search_path='' as $$
declare
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or private.is_library_owner(auth.uid()) is not true then
    raise exception 'Somente para a curadoria' using errcode='42501';
  end if;
  if days is null or days not in (1,7,30,90) then raise exception 'Período inválido'; end if;
  return query select t.metric,t.bucket,sum(t.hits)::bigint from private.ug_traffic t
    where t.day between today-(days-1) and today group by 1,2 order by 1,3 desc,2;
end $$;
create function public.ug_report(days int)
returns table(metric text,bucket text,hits bigint)
language sql stable security invoker set search_path='' as $$
  select * from private.ug_report(days);
$$;

revoke all on function private.ug_count(text,text),public.ug_count(text,text),private.ug_report(int),public.ug_report(int) from public,anon,authenticated;
grant execute on function private.ug_count(text,text),public.ug_count(text,text) to anon,authenticated;
grant execute on function private.ug_report(int),public.ug_report(int) to authenticated;
