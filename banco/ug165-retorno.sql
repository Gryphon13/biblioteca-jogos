-- Retorno à ug164. A fila, os atalhos e a proteção dos rascunhos são preservados.
DROP TRIGGER IF EXISTS ng_delete ON public.ug_divulgacao;
DROP TRIGGER IF EXISTS ng_status ON public.ug_divulgacao;

CREATE OR REPLACE FUNCTION private.ng_auto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if tg_table_name='cp_articles' then
   if new.status='published' then perform private.ng_generate('cp:'||new.id,new.content->>'title','#contraponto/ler/'||new.id,null); end if;
 elsif new.status<>'archived' then
   perform private.ng_generate('post:'||new.id,new.content->>'headline',
   case when new.content->>'workId' is not null and private.ng_valid('#obra/'||(new.content->>'workId')) then '#obra/'||(new.content->>'workId') else new.content->>'section' end,
   new.content->>'until');
 end if;
 return new;
exception when check_violation or raise_exception then
 -- Uma sugestão antiga com rota incompatível não deve impedir a gravação da pauta.
 return new;
end $function$;

CREATE OR REPLACE FUNCTION private.ng_prepare()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if not private.ng_valid(new.target) then raise exception 'Destino indisponível'; end if;
 if tg_op='UPDATE' then
   new.updated=clock_timestamp();
   if pg_trigger_depth()=1 then new.custom=true; end if;
 end if;
 return new;
end $function$;
