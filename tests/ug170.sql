-- Somente em tests/esquema.mjs, no PostgreSQL descartável e sem rede.
begin;
set local plpgsql.check_asserts=on;
delete from ug_dispatch.cards_queue;
insert into ug_divulgacao(id,content) values
 ('sequencia','{"storyOnly":true,"headline":"Story fictício","section":"#livros"}'),
 ('descartar','{"storyOnly":true,"headline":"Outra sequência"}');
update ug_divulgacao set content=content||'{"headline":"Story revisto"}' where id='sequencia';
update ug_divulgacao set status='approved' where id in ('sequencia','descartar');
update ug_divulgacao set status='archived' where id='descartar';
delete from ug_divulgacao where id='descartar';
do $$begin
 assert not exists(select from ug_dispatch.cards_queue),'Story acionou o gerador';
 assert not exists(select from ug_links where origin='post:sequencia'),'Story recebeu cartão';
end$$;

insert into works(id,kind,title,published) values('livro-170','Livro','Livro de teste',true);
insert into ug_divulgacao(id,content) values
 ('livro-170','{"fromStory":true,"headline":"Feed do livro","workId":"livro-170","section":"#livros"}');
update ug_divulgacao set status='approved' where id='livro-170';
do $$begin
 assert exists(select from ug_links where origin='post:livro-170' and target='#obra/livro-170');
end$$;
insert into ug_envios(post,revision,state,due,manual) select id,revision,'sent',now(),true from ug_divulgacao where id in ('sequencia','livro-170');
set local test.uid='00000000-0000-0000-0000-000000000001';
set local role authenticated;
do $$begin
 assert exists(select from ug_feed_report(7) where headline='Feed do livro');
 assert not exists(select from ug_feed_report(7) where headline='Story revisto');
end$$;
reset role;
-- Mesmo um cartão personalizado com um destino genérico legítimo deve
-- desaparecer quando a obra vinculada deixa de ser pública.
update ug_links set title='Título alternativo 170',target='#livros' where origin='post:livro-170';
insert into ug_preview_cards(code,heading) select slug,'Arte alternativa 170' from ug_links where origin='post:livro-170';
set local role anon;
do $$begin
 assert ng_public_cards()::text like '%Título alternativo 170%';
 assert ng_public_cards()::text like '%Arte alternativa 170%';
end$$;
reset role;
delete from ug_dispatch.cards_queue;
update works set published=false where id='livro-170';
do $$begin
 assert exists(select from ug_dispatch.cards_queue),'Retirada sem atualização';
end$$;
insert into ug_divulgacao(id,content) values
 ('tardio','{"fromStory":true,"workId":"livro-170","section":"#livros","headline":"Texto retirado"}'),
 ('sem-ficha','{"fromStory":true,"section":"#livros","headline":"Sem vínculo"}'),
 ('outra-pauta','{"workId":"livro-170","section":"#livros","headline":"Outra obra retirada"}');
update ug_divulgacao set status='approved' where id in ('tardio','sem-ficha','outra-pauta');
do $$begin
 assert not exists(select from ug_links where origin in ('post:tardio','post:sem-ficha','post:outra-pauta'));
end$$;
set local role anon;
do $$begin
 assert ng_public_cards()::text !~ 'Título alternativo 170|Arte alternativa 170|Texto retirado|Sem vínculo|Outra obra retirada|Story revisto';
end$$;
reset role;
update works set published=true where id='livro-170';
set local role anon;
do $$begin
 assert ng_public_cards()::text like '%Arte alternativa 170%';
end$$;
reset role;
delete from ug_dispatch.cards_queue;
delete from works where id='livro-170';
do $$begin
 assert exists(select from ug_dispatch.cards_queue),'Exclusão sem atualização';
 assert ng_public_cards()::text !~ 'Título alternativo 170|Arte alternativa 170';
end$$;

insert into game_cards(id,data,updated_at) values('00000000-0000-0000-0000-000000000170','{"title":"Aventura"}',now());
insert into ug_divulgacao(id,content) values('jogo170','{"workId":"game:aventura","section":"#games-biblioteca","headline":"Carrossel de teste 170"}');
update ug_divulgacao set status='approved' where id='jogo170';
delete from ug_dispatch.cards_queue;
do $$declare game uuid:='00000000-0000-0000-0000-000000000170';begin
 assert ng_public_cards()::text like '%Carrossel de teste 170%';
 update game_cards set data=data||'{"rating":3}' where id=game;
 assert not exists(select from ug_dispatch.cards_queue);
 update game_cards set data='{}' where id=game;
 assert exists(select from ug_dispatch.cards_queue);
 assert ng_public_cards()::text not like '%Carrossel de teste 170%';
 update ug_links set active=false where origin='post:jogo170';
 assert found;
 begin
   update ug_links set active=true where origin='post:jogo170';
   assert false,'Reativou atalho inválido';
 exception when raise_exception then assert sqlerrm='Destino indisponível'; end;
 delete from ug_dispatch.cards_queue;
 update game_cards set data='{"title":"Aventura"}' where id=game;
 update ug_links set active=true where origin='post:jogo170';
 assert exists(select from ug_dispatch.cards_queue);
 assert ng_public_cards()::text like '%Carrossel de teste 170%';
 delete from ug_dispatch.cards_queue;
 delete from game_cards where id=game;
 assert exists(select from ug_dispatch.cards_queue);
end$$;

-- Os sinais têm de vir do servidor. Uma recusa ou uma execução em curso
-- jamais equivale a "GitHub consultado e ocioso".
delete from ug_dispatch.cards_queue;
do $$declare
 idle jsonb:=jsonb_build_object('cardsIdle',true,'lastCards',jsonb_build_object('conclusion','success','updated_at',now()-interval '110 minutes'));
 stamp timestamptz:=now()+interval '90 seconds';
begin
 assert not has_table_privilege('authenticated','ug_checks','INSERT');
 assert not has_table_privilege('anon','ug_checks','INSERT');
 assert not has_function_privilege('authenticated','ug_dispatch.watch_cards()','EXECUTE');
 assert not has_function_privilege('anon','ug_dispatch.watch_cards()','EXECUTE');
 insert into ug_checks(items) values
  (idle-'cardsIdle'), (idle-'lastCards'), (idle||'{"cardsIdle":false}'),
  (jsonb_set(idle,'{lastCards,conclusion}','"failure"')),
  (jsonb_set(idle,'{lastCards,updated_at}','"invalido"')),
  (jsonb_set(idle,'{lastCards,updated_at}',to_jsonb(now()-interval '109 minutes')));
 insert into ug_checks(at,items) values(now()-interval '15 minutes',idle);
 assert not exists(select from ug_dispatch.cards_queue),'Repetição sem elegibilidade';
 insert into ug_dispatch.cards_queue values(true,stamp);
 insert into ug_checks(items) values(idle);
 assert exists(select from ug_dispatch.cards_queue where changed=stamp),'Espera de prévia encurtada';
 delete from ug_dispatch.cards_queue;
 set local role service_role;
 insert into ug_checks(items) values(idle);
 reset role;
 assert exists(select from ug_dispatch.cards_queue),'Não repôs execução atrasada';
 delete from ug_dispatch.cards_queue;
 insert into ug_checks(items) values(idle);
 assert not exists(select from ug_dispatch.cards_queue),'Pedido duplicado na mesma hora';
 update private.ug_last_command set started=now()-interval '1 hour' where kind='cards';
 insert into ug_checks(items) values(idle);
 assert exists(select from ug_dispatch.cards_queue),'Trava permanente de novas tentativas';
end$$;
rollback;
