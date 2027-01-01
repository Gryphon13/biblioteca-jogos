-- ios147. A mesa de edição e o histórico nunca são lidos pelo visitante.
create table public.ug_grifo_desk(
 id uuid primary key default gen_random_uuid(),
 revision integer not null default 1,
 content jsonb not null check(jsonb_typeof(content)='object' and length(btrim(content->>'headline'))>0 and octet_length(content::text)<2200000),
 updated_at timestamptz not null default now()
);
create table public.ug_grifo_history(
 id uuid not null references public.ug_grifo_desk on delete cascade,
 revision integer not null, content jsonb not null, updated_at timestamptz not null,
 primary key(id,revision)
);
-- Uma edição publicada só muda mediante nova publicação explícita.
create table public.ug_grifos(
 id uuid primary key references public.ug_grifo_desk,
 revision integer not null, content jsonb not null,
 published_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 featured boolean not null default false
);
create unique index ug_grifo_one on public.ug_grifos(featured) where featured;
alter table public.ug_grifo_desk enable row level security;
alter table public.ug_grifo_history enable row level security;
alter table public.ug_grifos enable row level security;
revoke all on public.ug_grifo_desk,public.ug_grifo_history,public.ug_grifos from public,anon,authenticated;
grant select,insert,update,delete on public.ug_grifo_desk,public.ug_grifos to authenticated;
grant select,insert on public.ug_grifo_history to authenticated;
grant select on public.ug_grifos to anon;
grant select on public.ug_grifos,public.ug_grifo_history,public.ug_grifo_desk to service_role;
create policy grifo_owner on public.ug_grifo_desk for all to authenticated using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));
create policy grifo_owner on public.ug_grifo_history for all to authenticated using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));
create policy grifo_owner on public.ug_grifos for all to authenticated using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));
create policy grifo_read on public.ug_grifos for select to anon,authenticated using (true);
create trigger grifo_preview after insert or update of content or delete on public.ug_grifos for each row execute function ug_dispatch.extra_preview();

create function public.ug_grifo_edit(action text,item uuid,expected int,fields jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare d public.ug_grifo_desk; c jsonb;
begin
 if private.is_library_owner(auth.uid()) is not true then raise exception 'Acesso restrito'; end if;
 if action='save' and item is not null and expected is null then
   insert into public.ug_grifo_desk(id,content) values(item,fields) on conflict(id) do nothing;
   if not exists(select from public.ug_grifo_desk where id=item and revision=1 and content=fields)
     then raise exception 'Reabra a edição atual'; end if;
   return item;
 end if;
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
revoke all on function public.ug_grifo_edit(text,uuid,int,jsonb) from public,anon;
grant execute on function public.ug_grifo_edit(text,uuid,int,jsonb) to authenticated;

-- Os links da Central nunca podem antecipar o título de uma edição privada.
drop trigger ng_studio on public.ug_divulgacao;
create trigger ng_studio after insert or update of content,status on public.ug_divulgacao
 for each row when (new.content->>'extraId' is null and new.content->>'grifoId' is null) execute function private.ng_auto();
create function private.ug_grifo_review() returns trigger language plpgsql security definer set search_path='' as $$
declare c jsonb; approved boolean;
begin
 if tg_table_name='ug_divulgacao' then
   c:=new.content;
   if tg_op='UPDATE' and old.content ? 'grifoId' and old.content->>'grifoId' is distinct from c->>'grifoId' then raise exception 'Preserve o vínculo do grifo'; end if;
   if new.status<>'approved' then return new; end if;
 else
   select content,status='approved' and revision=new.revision into c,approved from public.ug_divulgacao where id=new.post for share;
   if tg_table_name='ug_envios' and c ? 'grifoId' then
     -- A tentativa já passou pela revisão antes de sair para o Instagram.
     if tg_op='UPDATE' and approved and old.state in ('sending','uncertain') and new.state='sent'
       and old.post=new.post and old.revision=new.revision and old.due=new.due
       and not old.manual and not new.manual then return new; end if;
     if new.manual and new.state='sent' and (tg_op='INSERT' or old.state in ('failed','canceled')) and exists(
       select from public.ug_divulgacao p join public.ug_grifo_desk d on d.id=(p.content->>'grifoId')::uuid
       where p.id=new.post and p.revision=new.revision and p.status in ('draft','approved')
         and (d.revision=(c->>'grifoRevision')::int or exists(
           select from public.ug_grifo_history h where h.id=d.id and h.revision=(c->>'grifoRevision')::int))
       for share of p,d
     ) then return new; end if;
   end if;
 end if;
 if c ? 'grifoId' and (approved is false or not exists(
  select from public.ug_grifo_desk where id=(c->>'grifoId')::uuid and revision=(c->>'grifoRevision')::int for share
 )) then raise exception 'Revise a edição do Grifo nosso'; end if;
 return new;
end $$;
revoke all on function private.ug_grifo_review() from public,anon,authenticated;
create trigger z_grifo_review before insert or update on public.ug_divulgacao for each row execute function private.ug_grifo_review();
create trigger grifo_kit before insert or update of requested on public.ug_kit_email for each row execute function private.ug_grifo_review();
create trigger grifo_story before insert or update of requested on public.ug_story_email for each row execute function private.ug_grifo_review();
create trigger grifo_send before insert or update of state on public.ug_envios for each row when(new.state in ('queued','running','sending','sent')) execute function private.ug_grifo_review();
create view public.ug_grifo_reader with (security_invoker=true) as
select id,revision,content->>'headline' as headline,content->>'subtitle' as subtitle,
 content->'music' as music,content->'works' as works, (content->'albumCover')-'scene' as "albumCover",
 (select jsonb_agg(v-'scene' order by n) from jsonb_array_elements(content->'items') with ordinality a(v,n)) as items
from public.ug_grifos;
revoke all on public.ug_grifo_reader from public,anon,authenticated;
grant select on public.ug_grifo_reader to anon,authenticated;
notify pgrst,'reload schema';
