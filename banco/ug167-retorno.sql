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
   and exists(select from public.ug_links l where l.slug=c.code and active and (expires is null or expires>now()) and private.ng_valid(target))));
$function$;

CREATE OR REPLACE FUNCTION public.ug_publicado_no_app(p text, v integer, permalink text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item public.ug_divulgacao%rowtype;
begin
 if permalink is not null and permalink !~ '^https://www\.instagram\.com/(p|reel)/[a-zA-Z0-9_-]{4,80}/$' then return null;end if;
 select * into item from public.ug_divulgacao where id=p and revision=v and status in ('draft','approved') for update;
 if not found or exists (select from public.ug_envios where post=p and state not in ('failed','canceled')) then return null;end if;
 if item.status='draft' then
  update public.ug_divulgacao set status='approved' where id=p returning * into item;
 end if;
 insert into public.ug_envios(post,revision,state,due,updated,result,link)
 values(p,item.revision,'sent',now(),now(),'Publicação manual confirmada por você.',permalink)
 on conflict(post) do update set state='sent',revision=excluded.revision,due=now(),updated=now(),result=excluded.result,link=excluded.link,files='{}',container=null,media_id=null
 where ug_envios.state in ('failed','canceled');
 if not found then raise exception 'Já existe um envio';end if;
 return item.revision;
end $function$;

CREATE OR REPLACE FUNCTION public.ug_signals()
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
select jsonb_build_object(
 'now',now(),
 'backup',(select jsonb_build_object('start',started,'at',saved_at,'warning',warning,'review',review) from private.ug_backup_health where singleton),
 'profiles',(select jsonb_object_agg(profile,jsonb_build_object('state',status,'at',checked_at,'rotation',rotation,'expiry',expires_at,'renewed',renewed_at,'estimated',estimated)) from public.ug_ig_access),
 'cp',(select jsonb_build_object('mac',heartbeat,'ig',instagram_at,'failed',instagram_error,'running',instagram_request is not null) from private.cp_health where singleton),
 'desk',(select jsonb_build_object('total',count(*),'waiting',count(*)filter(where synced_revision is distinct from revision),'synced',max(synced_at),
 'conflicts',count(*)filter(where conflict is not null),'work',count(*)filter(where status in ('draft','review')),
 'published',count(*)filter(where status='published'),'linked',count(*)filter(where status='published' and coalesce(content->>'substack_url','')<>''),
 'changed',max(changed_at)) from public.cp_desk where status<>'archived'),
 'comments',(select count(*) from public.cp_comments where not approved),
 'community',(select count(*) from public.contributions where approved_at is null),
 'drafts',(select count(*) from public.works where not published),
 'mail',(select jsonb_build_object('sent',max(created_at) filter(where result='sent'),'failed',max(created_at) filter(where result like 'failure%')) from private.cp_delivery),
 'feed',(select jsonb_build_object('published',max(updated)filter(where state='sent'),'failed',count(*)filter(where state in ('failed','uncertain')),
 'active',count(*)filter(where state in ('queued','running','sending')),'next',min(due)filter(where state='queued')) from public.ug_envios),
 'studio',(select count(*) from public.ug_divulgacao where status='draft'),
 'games',(select jsonb_build_object('changed',max(updated_at),'total',count(*)) from public.games where coalesce(data->>'deletedAt','')='')
)
$function$;

create or replace function public.ug_grifo_edit(action text,item uuid,expected int,fields jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare d public.ug_grifo_desk; c jsonb;
begin
 if private.is_library_owner(auth.uid()) is not true then raise exception 'Acesso restrito'; end if;
 if action='save' and item is null then
   insert into public.ug_grifo_desk(content) values(fields) returning * into d;
   return d.id;
 end if;
 select * into d from public.ug_grifo_desk where id=item and revision=expected for update;
 if not found then raise exception 'Reabra a edição atual'; end if;
 if action='save' then
   insert into public.ug_grifo_history values(d.id,d.revision,d.content,d.updated_at);
   update public.ug_grifo_desk set content=fields,revision=revision+1,updated_at=now() where id=item;
 elsif action in ('publish','feature') then
   -- Lista fechada. Nunca incluir legenda social, notas de trabalho ou versões antigas.
   c:=jsonb_build_object('headline',d.content->>'headline','subtitle',d.content->>'subtitle',
     'albumCover',d.content->'albumCover','items',d.content->'items','works',d.content->'works','music',d.content->'music');
   if coalesce(btrim(c->>'headline'),'')='' or coalesce(c#>>'{albumCover,scene}','') !~ '^data:image/jpeg;base64,/9j/'
     or coalesce(jsonb_array_length(c->'items'),0) not between 1 and 19 or exists(
       select from jsonb_array_elements(c->'items') v where coalesce(btrim(v->>'title'),'')=''
       or coalesce(btrim(v->>'line'),'')='' or coalesce(v->>'scene','') !~ '^data:image/jpeg;base64,/9j/'
     ) then raise exception 'Confira os textos e imagens'; end if;
   if action='feature' then update public.ug_grifos set featured=false where featured and id<>item; end if;
   insert into public.ug_grifos(id,revision,content,featured) values(item,d.revision,c,action='feature')
    on conflict(id) do update set content=excluded.content,revision=excluded.revision,updated_at=now(),featured=excluded.featured;
 elsif action='remove' then
   update public.ug_grifos set featured=false where id=item;
 elsif action='withdraw' then
   delete from public.ug_grifos where id=item;
 elsif action='delete' then
   delete from public.ug_grifo_desk where id=item; -- FK impede excluir edição pública.
 else raise exception 'Ação inválida';
 end if;
 return item;
end $$;

create or replace function private.ug_grifo_review() returns trigger language plpgsql security definer set search_path='' as $$
declare c jsonb; approved boolean;
begin
 if tg_table_name='ug_divulgacao' then
   c:=new.content;
   if tg_op='UPDATE' and old.content ? 'grifoId' and old.content->>'grifoId' is distinct from c->>'grifoId' then raise exception 'Preserve o vínculo do grifo'; end if;
   if new.status<>'approved' then return new; end if;
 else
   select content,status='approved' and revision=new.revision into c,approved from public.ug_divulgacao where id=new.post for share;
 end if;
 if c ? 'grifoId' and (approved is false or not exists(
  select from public.ug_grifo_desk where id=(c->>'grifoId')::uuid and revision=(c->>'grifoRevision')::int for share
 )) then raise exception 'Revise a edição do Grifo nosso'; end if;
 return new;
end $$;

-- Conservar generated_route para preservar os destinos dos cartões.
drop function if exists public.ug_discard_work(text,jsonb);
drop function if exists public.ug_update_work(text,jsonb,jsonb);
drop function if exists private.ng_choice_valid(text);

select cron.alter_job(jobid,command:=$job$
 delete from private.ug_letter_members where confirmed is null and requested<now()-interval '48 hours';
 delete from private.ug_letter_usage where stamp<now()-interval '24 hours';
 delete from private.ug_letter_receipts where week+7<=current_date-90;
$job$) from cron.job where jobname='ug-letter-expiry';

notify pgrst,'reload schema';
