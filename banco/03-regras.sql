-- Universo Gryphon · estrutura de 23/12/2026 · somente em uma instalação vazia.
begin;
set local search_path=public,pg_catalog;
CREATE TRIGGER validate_contribution BEFORE INSERT OR UPDATE ON public.contributions FOR EACH ROW EXECUTE FUNCTION private.check_contribution();
CREATE TRIGGER cp_request_preview AFTER INSERT OR UPDATE OF status, content ON public.cp_articles FOR EACH ROW EXECUTE FUNCTION ug_dispatch.ask_preview();
CREATE TRIGGER cp_version BEFORE INSERT OR UPDATE ON public.cp_articles FOR EACH ROW EXECUTE FUNCTION private.cp_version();
CREATE TRIGGER desk_new AFTER INSERT ON public.cp_articles FOR EACH ROW EXECUTE FUNCTION private.desk_new();
CREATE TRIGGER ng_article AFTER INSERT OR UPDATE OF status, content ON public.cp_articles FOR EACH ROW EXECUTE FUNCTION private.ng_auto();
CREATE TRIGGER ug_cleanup_articles AFTER DELETE ON public.cp_articles FOR EACH ROW EXECUTE FUNCTION private.ug_drop_links();
CREATE TRIGGER cp_check_comment BEFORE INSERT ON public.cp_comments FOR EACH ROW EXECUTE FUNCTION private.cp_check_comment();
CREATE TRIGGER desk_change BEFORE UPDATE ON public.cp_desk FOR EACH ROW EXECUTE FUNCTION private.desk_change();
CREATE TRIGGER refresh_game_card AFTER INSERT OR DELETE OR UPDATE ON public.games FOR EACH ROW EXECUTE FUNCTION private.publish_game();
CREATE TRIGGER guardar_ranking AFTER UPDATE OF content ON public.ug_divulgacao FOR EACH ROW EXECUTE FUNCTION private.ug_rank_history();
CREATE TRIGGER ng_studio AFTER INSERT OR UPDATE OF content, status ON public.ug_divulgacao FOR EACH ROW WHEN (((new.content ->> 'extraId'::text) IS NULL)) EXECUTE FUNCTION private.ng_auto();
-- A retirada pode ocorrer sem gravar um atalho. Usar a mesma fila que
-- preserva a espera de uma prévia já solicitada e reúne pedidos simultâneos.
CREATE OR REPLACE TRIGGER ng_status AFTER UPDATE ON public.ug_divulgacao
 FOR EACH ROW WHEN (old.status IS DISTINCT FROM new.status AND
   (new.status IN ('approved','archived') OR old.status='approved') AND
   (old.content->>'storyOnly' IS DISTINCT FROM 'true' OR new.content->>'storyOnly' IS DISTINCT FROM 'true') AND
   old.content->>'extraId' IS NULL AND old.content->>'grifoId' IS NULL)
 EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_delete AFTER DELETE ON public.ug_divulgacao
 FOR EACH ROW WHEN (old.content->>'extraId' IS NULL AND old.content->>'grifoId' IS NULL
   AND old.content->>'storyOnly' IS DISTINCT FROM 'true')
 EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_watch AFTER INSERT ON public.ug_checks
 FOR EACH ROW EXECUTE FUNCTION ug_dispatch.watch_cards();
-- A retirada da última cópia e a restauração também mudam ug_linkable.
CREATE OR REPLACE TRIGGER ng_game_title AFTER UPDATE OF data ON public.game_cards
 FOR EACH ROW WHEN ((old.data->>'title') IS DISTINCT FROM (new.data->>'title')) EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_game_copy AFTER INSERT OR DELETE ON public.game_cards
 FOR EACH ROW EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_work_visibility AFTER UPDATE OF published ON public.works
 FOR EACH ROW WHEN (old.published IS DISTINCT FROM new.published) EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE OR REPLACE TRIGGER ng_work_delete AFTER DELETE ON public.works
 FOR EACH ROW WHEN (old.published) EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE TRIGGER revisar_divulgacao BEFORE UPDATE ON public.ug_divulgacao FOR EACH ROW EXECUTE FUNCTION private.ug_revisar_divulgacao();
CREATE TRIGGER ug_proteger_agenda BEFORE UPDATE ON public.ug_divulgacao FOR EACH ROW EXECUTE FUNCTION private.ug_proteger_agenda();
CREATE TRIGGER z_extra_material BEFORE INSERT OR UPDATE ON public.ug_divulgacao FOR EACH ROW EXECUTE FUNCTION private.ug_extra_check_material();
CREATE TRIGGER extra_agenda BEFORE INSERT OR UPDATE OF state ON public.ug_envios FOR EACH ROW WHEN ((new.state = ANY (ARRAY['queued'::text, 'running'::text, 'sending'::text, 'sent'::text]))) EXECUTE FUNCTION private.ug_extra_check_material();
CREATE TRIGGER extra_request_preview AFTER UPDATE OF published_at, title, body, jpeg, alt ON public.ug_extra FOR EACH ROW WHEN (((new.published_at IS NOT NULL) OR (old.published_at IS NOT NULL))) EXECUTE FUNCTION ug_dispatch.extra_preview();
CREATE TRIGGER extra_stale AFTER DELETE OR UPDATE OF updated_at, published_at, title, body, jpeg, alt ON public.ug_extra FOR EACH ROW EXECUTE FUNCTION private.ug_extra_stale();
CREATE TRIGGER extra_kit BEFORE INSERT OR UPDATE OF requested ON public.ug_kit_email FOR EACH ROW EXECUTE FUNCTION private.ug_extra_check_material();
CREATE TRIGGER ng_prepare BEFORE INSERT OR UPDATE ON public.ug_links FOR EACH ROW EXECUTE FUNCTION private.ng_prepare();
CREATE TRIGGER ng_request_preview AFTER INSERT OR DELETE OR UPDATE ON public.ug_links FOR EACH STATEMENT EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE TRIGGER ng_edit_preview AFTER INSERT OR DELETE OR UPDATE ON public.ug_preview_cards FOR EACH STATEMENT EXECUTE FUNCTION ug_dispatch.ask_cards();
CREATE TRIGGER limitar_ranking AFTER INSERT OR UPDATE OF saved_at ON public.ug_rank_versions FOR EACH ROW EXECUTE FUNCTION private.ug_rank_trim();
CREATE TRIGGER extra_story BEFORE INSERT OR UPDATE OF requested ON public.ug_story_email FOR EACH ROW EXECUTE FUNCTION private.ug_extra_check_material();
CREATE TRIGGER ug_cleanup_links AFTER DELETE ON public.works FOR EACH ROW EXECUTE FUNCTION private.ug_drop_links();

create policy "Somente agendador" on private.ug_last_command as RESTRICTIVE for ALL to anon,authenticated
  using (false)
  with check (false);

create policy "contribute" on public.contributions as PERMISSIVE for INSERT to authenticated
  with check (((author = ( SELECT auth.uid() AS uid)) AND (approved_at IS NULL)));

create policy "discard" on public.contributions as PERMISSIVE for DELETE to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "moderate" on public.contributions as PERMISSIVE for UPDATE to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "visible" on public.contributions as PERMISSIVE for SELECT to anon,authenticated
  using (((approved_at IS NOT NULL) OR ( SELECT private.is_library_owner(auth.uid()) AS is_library_owner)));

create policy "cp_owner" on public.cp_articles as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "cp_read" on public.cp_articles as PERMISSIVE for SELECT to anon,authenticated
  using ((status = 'published'::text));

create policy "cp_comment_owner" on public.cp_comments as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "cp_comment_read" on public.cp_comments as PERMISSIVE for SELECT to anon,authenticated
  using ((approved AND (EXISTS ( SELECT 1
   FROM cp_articles a
  WHERE ((a.id = cp_comments.article) AND (a.status = 'published'::text))))));

create policy "cp_submit" on public.cp_comments as PERMISSIVE for INSERT to authenticated
  with check (((author = ( SELECT auth.uid() AS uid)) AND (NOT approved) AND (reply IS NULL) AND (EXISTS ( SELECT 1
   FROM cp_articles a
  WHERE ((a.id = cp_comments.article) AND (a.status = 'published'::text))))));

create policy "desk_owner" on public.cp_desk as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "history_owner" on public.cp_history as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "cp_images_owner" on public.cp_images as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "cp_images_read" on public.cp_images as PERMISSIVE for SELECT to anon,authenticated
  using ((EXISTS ( SELECT 1
   FROM cp_articles a
  WHERE ((a.id = cp_images.article) AND (a.status = 'published'::text)))));

create policy "Fichas públicas" on public.game_cards as PERMISSIVE for SELECT to anon,authenticated
  using (true);

create policy "Editar apenas meus jogos" on public.games as PERMISSIVE for UPDATE to authenticated
  using ((( SELECT auth.uid() AS uid) = owner_id))
  with check ((( SELECT auth.uid() AS uid) = owner_id));

create policy "Excluir apenas meus jogos" on public.games as PERMISSIVE for DELETE to authenticated
  using ((( SELECT auth.uid() AS uid) = owner_id));

create policy "Inserir apenas meus jogos" on public.games as PERMISSIVE for INSERT to authenticated
  with check ((( SELECT auth.uid() AS uid) = owner_id));

create policy "Ler apenas meus jogos" on public.games as PERMISSIVE for SELECT to authenticated
  using ((( SELECT auth.uid() AS uid) = owner_id));

create policy "Somente o dono edita" on public.games as RESTRICTIVE for UPDATE to authenticated
  using (private.is_library_owner(( SELECT auth.uid() AS uid)));

create policy "Somente o dono exclui" on public.games as RESTRICTIVE for DELETE to authenticated
  using (private.is_library_owner(( SELECT auth.uid() AS uid)));

create policy "Somente o dono insere" on public.games as RESTRICTIVE for INSERT to authenticated
  with check (private.is_library_owner(( SELECT auth.uid() AS uid)));

create policy "curator" on public.picks as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "public_picks" on public.picks as PERMISSIVE for SELECT to anon,authenticated
  using ((EXISTS ( SELECT 1
   FROM works w
  WHERE ((w.id = picks.work_id) AND w.published))));

create policy "curator" on public.pinned_news as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "public_pins" on public.pinned_news as PERMISSIVE for SELECT to anon,authenticated
  using (true);

create policy "active" on public.ug_channels as PERMISSIVE for SELECT to anon,authenticated
  using ((state = 'active'::text));

create policy "curator" on public.ug_channels as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "Monitor interno" on public.ug_checks as RESTRICTIVE for ALL to anon,authenticated
  using (false)
  with check (false);

create policy "connections_curator" on public.ug_connections as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "connections_published" on public.ug_connections as PERMISSIVE for SELECT to anon,authenticated
  using (((state = 'approved'::text) AND (origin IN ( SELECT ug_linkable.id
   FROM ug_linkable)) AND (target IN ( SELECT ug_linkable.id
   FROM ug_linkable))));

create policy "Gestão privada" on public.ug_divulgacao as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "destacar" on public.ug_editorial_links as PERMISSIVE for UPDATE to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "gravar" on public.ug_editorial_links as PERMISSIVE for INSERT to authenticated
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "leitura" on public.ug_editorial_links as PERMISSIVE for SELECT to anon,authenticated
  using (true);

create policy "Somente curador" on public.ug_envios as PERMISSIVE for SELECT to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "extra_change" on public.ug_extra as PERMISSIVE for UPDATE to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "extra_new" on public.ug_extra as PERMISSIVE for INSERT to authenticated
  with check (((published_at IS NULL) AND (NOT featured) AND ( SELECT private.is_library_owner(auth.uid()) AS is_library_owner)));

create policy "extra_read" on public.ug_extra as PERMISSIVE for SELECT to anon,authenticated
  using (((published_at IS NOT NULL) OR ( SELECT private.is_library_owner(auth.uid()) AS is_library_owner)));

create policy "curator" on public.ug_hidden_video as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "visibility" on public.ug_hidden_video as PERMISSIVE for SELECT to anon,authenticated
  using (true);

create policy "Sem acesso pelo site" on public.ug_ig_access as RESTRICTIVE for ALL to anon,authenticated
  using (false)
  with check (false);

create policy "kit_proprio" on public.ug_kit_email as PERMISSIVE for SELECT to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "ng_stats" on public.ug_link_hits as PERMISSIVE for SELECT to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "ng_service" on public.ug_link_service as PERMISSIVE for SELECT to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "ng_admin" on public.ug_links as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "ng_remove_lists" on public.ug_links as RESTRICTIVE for DELETE to authenticated
  using ((kind = 'list'::text));

create policy "links_edit" on public.ug_market_links as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "links_visible" on public.ug_market_links as PERMISSIVE for SELECT to anon,authenticated
  using (true);

create policy "editar" on public.ug_mira as PERMISSIVE for UPDATE to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "ler" on public.ug_mira as PERMISSIVE for SELECT to anon,authenticated
  using (true);

create policy "news_edit" on public.ug_news_sources as PERMISSIVE for UPDATE to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "news_read" on public.ug_news_sources as PERMISSIVE for SELECT to anon,authenticated
  using (true);

create policy "editor" on public.ug_preview_cards as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "runs_owner" on public.ug_price_runs as PERMISSIVE for SELECT to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "prices_visible" on public.ug_prices as PERMISSIVE for SELECT to anon,authenticated
  using ((EXISTS ( SELECT 1
   FROM works w
  WHERE ((w.id = ug_prices.work) AND w.published AND w.collected))));

create policy "gravar" on public.ug_rank_versions as PERMISSIVE for INSERT to authenticated
  with check (((revision = 0) AND ( SELECT private.is_library_owner(auth.uid()) AS is_library_owner)));

create policy "ler" on public.ug_rank_versions as PERMISSIVE for SELECT to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "retomar" on public.ug_rank_versions as PERMISSIVE for UPDATE to authenticated
  using (((revision = 0) AND ( SELECT private.is_library_owner(auth.uid()) AS is_library_owner)))
  with check (((revision = 0) AND ( SELECT private.is_library_owner(auth.uid()) AS is_library_owner)));

create policy "curator" on public.ug_scans as PERMISSIVE for SELECT to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "ug_owner_story_text" on public.ug_story_captions as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "story_proprio" on public.ug_story_email as PERMISSIVE for SELECT to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "watches_owner" on public.ug_watch as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "curator" on public.works as PERMISSIVE for ALL to authenticated
  using (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner))
  with check (( SELECT private.is_library_owner(auth.uid()) AS is_library_owner));

create policy "published" on public.works as PERMISSIVE for SELECT to anon,authenticated
  using (published);

create policy "Editar capas na minha pasta" on storage.objects as PERMISSIVE for UPDATE to authenticated
  using (((bucket_id = 'covers'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)))
  with check (((bucket_id = 'covers'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

create policy "Enviar capas na minha pasta" on storage.objects as PERMISSIVE for INSERT to authenticated
  with check (((bucket_id = 'covers'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

create policy "Excluir capas na minha pasta" on storage.objects as PERMISSIVE for DELETE to authenticated
  using (((bucket_id = 'covers'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

create policy "Somente o dono altera capas" on storage.objects as RESTRICTIVE for UPDATE to authenticated
  using (((bucket_id <> 'covers'::text) OR private.is_library_owner(( SELECT auth.uid() AS uid))));

create policy "Somente o dono apaga capas" on storage.objects as RESTRICTIVE for DELETE to authenticated
  using (((bucket_id <> 'covers'::text) OR private.is_library_owner(( SELECT auth.uid() AS uid))));

create policy "Somente o dono envia capas" on storage.objects as RESTRICTIVE for INSERT to authenticated
  with check (((bucket_id <> 'covers'::text) OR private.is_library_owner(( SELECT auth.uid() AS uid))));

-- A consulta usa as permissões de quem a chama. Nem o dono lê reservas de envio.
drop policy if exists ug_cover_owner on private.ug_cover_age;
create policy ug_cover_owner on private.ug_cover_age for select to authenticated
  using ((select private.is_library_owner(auth.uid())) is true);
grant select(section,item,started) on private.ug_cover_age to authenticated;
-- ug171 · ug_set_highlights esvazia todos os slots antes de reordenar os vídeos.
-- Observar a seleção final da transação, sem reiniciar o prazo de quem ficou.
drop trigger if exists ug_age_videos on public.ug_editorial_links;
create constraint trigger ug_age_videos after insert or update of slot,video,url or delete on public.ug_editorial_links
  deferrable initially deferred for each row execute function private.ug_cover_change('video');
drop trigger if exists ug_age_news on public.pinned_news;
create trigger ug_age_news after insert or update of url or delete on public.pinned_news
  for each statement execute function private.ug_cover_change('news');
drop trigger if exists ug_age_mira on public.ug_mira;
create trigger ug_age_mira after insert or update of escolhas or delete on public.ug_mira
  for each statement execute function private.ug_cover_change('mira');

commit;
