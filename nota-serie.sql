-- Avaliar uma pilha não muda a seleção da capa nem avalia os volumes.
create function public.ug_rate_series(key_id text, previous jsonb, patch jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if not coalesce(private.is_library_owner(auth.uid()),false)
   or key_id not like 'series:%' or length(key_id)>350 or jsonb_typeof(patch)<>'object'
   or patch-array['rating','personal_note','personal_mark']<>'{}'::jsonb
   or (patch->>'rating') !~ '^[1-5]$' or length(patch->>'personal_note')>400 then
    raise exception 'Avaliação inválida';
 end if;
 update public.ug_mira set extras=jsonb_set(extras,array[key_id],coalesce(extras->key_id,'{}'::jsonb)||patch)
 where id=1 and extras->key_id is not distinct from previous;
 if not found then raise exception 'A avaliação mudou. Atualize a página.'; end if;
end $$;
revoke all on function public.ug_rate_series(text,jsonb,jsonb) from public,anon;
grant execute on function public.ug_rate_series(text,jsonb,jsonb) to authenticated;
