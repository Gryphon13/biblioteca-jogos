CREATE OR REPLACE FUNCTION private.ng_public_cards()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 -- O link pode existir desde o rascunho. Exigir a aprovação atual também
 -- nas edições avulsas do cartão. Links manuais não dependem de uma pauta.
 with hidden as (
   select l.slug from public.ug_links l
   where l.origin like 'post:%' and not exists (
     select from public.ug_divulgacao p where p.id=substr(l.origin,6) and p.status='approved'
   )
 )
 select jsonb_build_object('links',(
   select jsonb_agg(jsonb_build_object('slug',slug,'title',title,'target',
    case when kind='list' and target not in ('#colecoes?sem=Infantil','#livros?tipo=Mang%C3%A1','#livros?tipo=Livro') then null else target end,
    'kind',kind) order by created)
   from public.ug_links where slug not in (select slug from hidden) and active and (expires is null or expires>now()) and private.ng_valid(target)
   and not (kind='list' and target ~ '[?&](id|itens|prioridade)=')
 ),'edits',(select coalesce(jsonb_object_agg(c.code,to_jsonb(c)-'code'-'generated_route'-'generated_volumes'),'{}') from public.ug_preview_cards c
   where c.code not in (select slug from hidden)
   and (exists(select from public.ug_links l where l.slug=c.code and l.active and (l.expires is null or l.expires>now()) and private.ng_valid(l.target))
        or (not exists(select from public.ug_links l where l.slug=c.code)
            and c.generated_route is not null))
   -- Um atalho válido não torna pública a personalização de uma obra retirada.
   and (c.generated_route is null or (
            case when c.generated_route like '#obra/series:%' then
              (select count(distinct v.value) from jsonb_each_text(case when jsonb_typeof(c.generated_volumes)='object'
                  then c.generated_volumes else '{}'::jsonb end) v join public.works w on w.id=v.key where w.published and w.collected)>=2
            else private.ng_valid(c.generated_route) end
            and (c.generated_route not like '#extras/%' or exists(select from public.ug_extra e where e.id::text=substr(c.generated_route,9) and e.published_at is not null))
            and (c.generated_route not like '#escolhas/%' or private.ng_choice_valid(substr(c.generated_route,11)))))));

$function$;
revoke all on function private.ng_public_cards() from public, anon, authenticated, service_role;
grant execute on function private.ng_public_cards() to anon;
grant execute on function private.ng_public_cards() to authenticated;
