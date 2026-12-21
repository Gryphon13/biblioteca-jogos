-- Depois de audiencia-detalhes.sql. Mantém os filtros, as permissões e os contadores existentes.
do $migration$
declare
  fn regprocedure;
  before_sql text;
  old_guard text := $guard$(hdr->>'origin') is distinct from 'https://gryphon13.github.io'$guard$;
  new_guard text := $guard$coalesce(hdr->>'origin','') not in ('https://gryphon13.github.io','https://www.universogryphon.com.br','https://universogryphon.com.br')$guard$;
begin
  foreach fn in array array['private.ug_count(text,text)'::regprocedure,'private.ug_open(text,text)'::regprocedure] loop
    before_sql := pg_get_functiondef(fn);
    if position(new_guard in before_sql)>0 then continue; end if;
    if position(old_guard in before_sql)=0 then raise exception 'Confira a validação de origem em %',fn; end if;
    execute replace(before_sql,old_guard,new_guard);
  end loop;
end $migration$;
