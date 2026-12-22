-- Aplicar com a publicação da nova capa.
alter table public.ug_links drop constraint ug_links_target_check,
  add constraint ug_links_target_check check (
    (kind in ('permanent','campaign') and length(target)<=250 and target ~ '^#(inicio|noticias|analises|games|games-biblioteca|biblioteca|colecoes|livros|mesa|indica|escolhas|comunidade|contato|sobre|lancamentos(/radar)?|ofertas(/(psn|xbox|steam|nintendo|humble))?|contraponto(/(ensaios|trilhas|autor|ler/[A-Za-z0-9_-]+))?|obra/[^[:cntrl:]#?]+)$')
    or (kind='list' and length(target)<=100000 and target ~ '^#(games-biblioteca|colecoes|livros|mesa|indica)([?](tipo|semTipo|genero|sem|itens|status|servico|plataforma|console|midia|prioridade|ordem|versoes|trofeus|id)=[a-zA-Z0-9.*%_+-]+(&(tipo|semTipo|genero|sem|itens|status|servico|plataforma|console|midia|prioridade|ordem|versoes|trofeus|id)=[a-zA-Z0-9.*%_+-]+)*)?$')
  );
update public.ug_links set target='#noticias' where slug='noticias' and target='#inicio';
