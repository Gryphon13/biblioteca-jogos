-- Executar apenas no editor privado do projeto. Conferência por título e console.
-- As origens de importação ficam no resultado local da consulta.
with versions as (
  select owner_id,id,data->>'title' title,data->>'console' console,
         data->>'source' source, data->>'format' format, updated_at,
         count(*) over (partition by owner_id,lower(trim(data->>'title')),data->>'console') copies
  from public.games
  where nullif(data->>'deletedAt','') is null and nullif(data->>'console','') is not null
)
select title,console,id,source,format,updated_at
from versions where copies>1
order by title,console,updated_at;
