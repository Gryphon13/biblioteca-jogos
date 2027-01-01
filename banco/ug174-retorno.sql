-- Manter a coluna para preservar os vínculos e a compatibilidade com o exportador.
drop function if exists public.ug_instagram_archive(text[]);
drop function if exists public.ug_index_instagram(text,integer,integer,text,text[],text);
revoke select(archive) on table public.ug_envios from authenticated;
CREATE OR REPLACE FUNCTION private.ug_count(section_key text, first_source text, lang_key text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  country text:=upper(hdr->>'cf-ipcountry');
  placement text:=case when first_source in ('ig-bio','ig-pessoal','ig-profissional','ig-gryphon') then first_source end;
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if placement is not null then first_source:='instagram'; end if;
  if coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')
     or coalesce(hdr->>'user-agent','') ~* 'bot|crawler|spider|preview|headless'
     or section_key is null or section_key not in
      ('inicio','analises','favoritos','lancamentos','ofertas','games','biblioteca','colecoes','livros','mesa','sobre','escolhas','indica','comunidade','contraponto','contato','extras','noticias','acervo-videos','carta','fontes','radar')
     or first_source not in ('instagram','whatsapp','facebook','youtube','substack','google','busca','no-dawn','direto','outros','app','qr')
     or (auth.uid() is not null and private.is_library_owner(auth.uid())) then return;
  end if;
  if country is null or country !~ '^[A-Z]{2}$' or country in ('XX','ZZ') then country:='??'; end if;
  insert into private.ug_traffic(day,metric,bucket,hits)
  select today,t.m,t.k,1 from (values
    ('page',section_key), ('origin',first_source),('country',country)
  ) as t(m,k) where t.m='page' or first_source is not null
  order by t.m,t.k
  on conflict(day,metric,bucket) do update set hits=private.ug_traffic.hits+1;
  if first_source is not null then
    insert into private.ug_detail(day,metric,bucket,hits)
    select today,m,k,1 from (values
      ('hour',to_char(now() at time zone 'America/Sao_Paulo','HH24')),
      ('placement',placement),
      ('language',case when lang_key is null then null when lang_key ~ '^[a-z]{2,3}$' then lang_key else 'und' end)
    ) as v(m,k) where k is not null order by m
    on conflict(day,metric,bucket) do update set hits=private.ug_detail.hits+1;
  end if;
end $function$;
revoke all on function private.ug_count(section_key text, first_source text, lang_key text) from public, anon, authenticated, service_role;
grant execute on function private.ug_count(section_key text, first_source text, lang_key text) to anon;
grant execute on function private.ug_count(section_key text, first_source text, lang_key text) to authenticated;
