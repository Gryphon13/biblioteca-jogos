-- ug165 · aplicar à ug164. Sem alterações em pautas ou atalhos.
-- A retirada pode ocorrer sem gravar um atalho. Usar a mesma fila que
-- preserva a espera de uma prévia já solicitada e reúne pedidos simultâneos.
CREATE OR REPLACE TRIGGER ng_status AFTER UPDATE ON public.ug_divulgacao
 FOR EACH ROW WHEN (old.status IS DISTINCT FROM new.status AND
   (new.status IN ('approved','archived') OR old.status='approved') AND
   old.content->>'extraId' IS NULL AND old.content->>'grifoId' IS NULL)
 EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_delete AFTER DELETE ON public.ug_divulgacao
 FOR EACH ROW WHEN (old.content->>'extraId' IS NULL AND old.content->>'grifoId' IS NULL)
 EXECUTE FUNCTION ug_dispatch.ask_cards();

CREATE OR REPLACE FUNCTION private.ng_auto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare dest text; previous_dest text;
begin
 if tg_table_name='cp_articles' then
   if new.status='published' then perform private.ng_generate('cp:'||new.id,new.content->>'title','#contraponto/ler/'||new.id,null); end if;
   return new;
 end if;
 dest:=case when new.content->>'workId' is not null and private.ng_valid('#obra/'||(new.content->>'workId')) then '#obra/'||(new.content->>'workId') else new.content->>'section' end;
 if tg_op='UPDATE' and new.content is distinct from old.content then
   -- Na ug164 até uma pausa marcava o link como personalizado. Acompanhar só campos
   -- herdados da pauta anterior, sem tocar no nome ou destino editado à mão.
   previous_dest:=case when old.content->>'workId' is not null and private.ng_valid('#obra/'||(old.content->>'workId')) then '#obra/'||(old.content->>'workId') else old.content->>'section' end;
   if new.content->>'headline' is distinct from old.content->>'headline' then
     update public.ug_links set title=left(coalesce(nullif(trim(new.content->>'headline'),''),'Universo Gryphon'),155)
       where origin='post:'||new.id and title=left(coalesce(nullif(trim(old.content->>'headline'),''),'Universo Gryphon'),155);
   end if;
 end if;
 if new.status<>'archived' then
   -- Uma rota incompatível não pode desfazer a retirada do título anterior.
   begin
     if previous_dest is not null and dest is not null and dest<>previous_dest then
       update public.ug_links set target=dest where origin='post:'||new.id and custom and target=previous_dest;
     end if;
     perform private.ng_generate('post:'||new.id,new.content->>'headline',dest,new.content->>'until');
   exception when check_violation or raise_exception then null;
   end;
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
 -- Um ensaio pode estar temporariamente fora do ar. Permitir apenas a
 -- troca interna do título herdado, sem autorizar um novo destino inválido.
 if not private.ng_valid(new.target) and not (
   tg_op='UPDATE' and pg_trigger_depth()>1 and coalesce(new.origin like 'post:%',false)
   and (to_jsonb(new)-'title')=(to_jsonb(old)-'title')
 ) then raise exception 'Destino indisponível'; end if;
 if tg_op='UPDATE' then
   new.updated=clock_timestamp();
   if pg_trigger_depth()=1 and (new.origin is null or new.origin not like 'post:%'
       or (to_jsonb(new)-'active'-'updated') is distinct from (to_jsonb(old)-'active'-'updated'))
   then new.custom=true; end if;
 end if;
 return new;
end $function$;
