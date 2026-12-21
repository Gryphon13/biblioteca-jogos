-- Executar depois de links.sql e radar.sql. Links de listas são internos e permanentes.
alter table public.ug_channels drop constraint ug_channels_area_check,
  add constraint ug_channels_area_check check (area in ('Games','Tecnologia','Leituras','Tela','Música','Mesa','Colecionismo','Hardware','Áudio e Eletrônicos'));

alter table public.ug_links drop constraint ug_links_target_check, drop constraint ug_links_kind_check,
  add constraint ug_links_target_check check (
    (kind in ('permanent','campaign') and length(target)<=250 and target ~ '^#(inicio|analises|games|games-biblioteca|biblioteca|colecoes|livros|mesa|indica|escolhas|comunidade|contato|sobre|lancamentos(/radar)?|ofertas(/(psn|xbox|steam|nintendo|humble))?|contraponto(/(ensaios|trilhas|autor|ler/[A-Za-z0-9_-]+))?|obra/[^[:cntrl:]#?]+)$')
    or (kind='list' and length(target)<=100000 and target ~ '^#(games-biblioteca|colecoes|livros|mesa|indica)([?](tipo|semTipo|genero|sem|itens|status|servico|plataforma|console|midia|prioridade|ordem|versoes|trofeus|id)=[a-zA-Z0-9.*%_+-]+(&(tipo|semTipo|genero|sem|itens|status|servico|plataforma|console|midia|prioridade|ordem|versoes|trofeus|id)=[a-zA-Z0-9.*%_+-]+)*)?$')
  );
alter table public.ug_link_hits drop constraint ug_link_hits_slug_fkey,
  add constraint ug_link_hits_slug_fkey foreign key(slug) references public.ug_links(slug) on update cascade on delete cascade;
create policy ng_remove_lists on public.ug_links as restrictive for delete to authenticated using(kind='list');
grant delete on public.ug_links to authenticated;

-- As permissões e políticas de ug_links e ug_link_service continuam valendo aqui.
create function public.ng_list(dest text, suggested text, caption text, manual boolean default false)
returns text language plpgsql security invoker set search_path='' as $$
declare chosen text; found_active boolean;
begin
 if not exists(select 1 from public.ug_link_service where ready) then return null; end if;
 if dest is null or dest !~ '^#(games-biblioteca|colecoes|livros|mesa|indica)([?]|$)' or length(dest)>100000 then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(67549213);
 select slug,active into chosen,found_active from public.ug_links
   where target=dest and kind in ('list','permanent') and (not manual or slug=suggested)
   order by active desc,created desc,slug limit 1;
 if chosen is not null then return case when found_active then chosen else '' end; end if;
 chosen:=suggested;
 if manual and exists(select 1 from public.ug_links where slug=chosen) then return null; end if;
 while chosen is null or exists(select 1 from public.ug_links where slug=chosen) loop
   chosen:='l-'||left(gen_random_uuid()::text,7);
 end loop;
 insert into public.ug_links(slug,title,target,kind) values(chosen,left(caption,155),dest,'list');
 return chosen;
end $$;
revoke all on function public.ng_list(text,text,text,boolean) from public,anon;
grant execute on function public.ng_list(text,text,text,boolean) to authenticated;

insert into public.ug_links(slug,title,target,kind) values
 ('lps-sem-infantil','Meus LPs · Sem Infantil','#colecoes?sem=Infantil','list'),
 ('mangas','Minhas leituras · Mangá','#livros?tipo=Mang%C3%A1','list')
 on conflict do nothing;

-- Não sobrescrever prioridades, pausas ou preferências existentes.
insert into public.ug_channels(channel,name,area,topic,state,language,priority) values
 ('UC7fN3sq7h2BDFtBrzXWo4Zg','Mind the Headphone','Áudio e Eletrônicos','Fones de ouvido','active','pt',1),
 ('UCb2vlvWWwJP9YquvIV3NhpQ','Mundo Conectado','Áudio e Eletrônicos','','active','pt',1),
 ('UCUK6jGLHv22a_-xDSDPn4hQ','Fraguas84','Hardware','','active','pt',1),
 ('UCyJfHnEgLnvrjQcPsR3UVeQ','Peperaio Hardware','Hardware','','active','pt',1),
 ('UCEf5U1dB5a2e2S-XUlnhxSA','Diolinux','Tecnologia','','active','pt',1),
 ('UCYbGCmOT5HJyH2yRlP4MOZQ','Oficina da Net','Áudio e Eletrônicos','','active','pt',1),
 ('UCAi6GKtTPoYxUheIbVhnwqw','RTINGS Home Theater','Áudio e Eletrônicos','Home theater','active','other',0),
 ('UCYaQPouGkxHluo2frZOoPWg','RTINGS R&D','Hardware','','active','other',0),
 ('UCWp1NY1KXGwcOh1RxKp_-FA','Audio Science Review','Áudio e Eletrônicos','Áudio e Hi-Fi','watch','other',0),
 ('UCF9cWy6zaWsgdAy-kv2q4VQ','Audioholics','Áudio e Eletrônicos','Home theater','active','other',0),
 ('UCW_IqM21u0J-zsKtCq4Gj2w','Erin''s Audio Corner','Áudio e Eletrônicos','Áudio e Hi-Fi','active','other',0),
 ('UCt44wdefZzrhNDYYAyEy3Xg','The Headphone Show','Áudio e Eletrônicos','Fones de ouvido','active','other',0),
 ('UCcCYOO2uYPnG-21WDOWdwew','HDTVTest','Áudio e Eletrônicos','TVs e projetores','active','other',0),
 ('UCnOIS_Yb-gVJjzKlauXrf9w','AVForums','Áudio e Eletrônicos','','active','other',0),
 ('UCI8iQa1hv7oV_Z8D35vVuSg','Hardware Unboxed','Hardware','','active','other',0),
 ('UChIs72whgZI9w6d6FhwGGHA','Gamers Nexus','Hardware','','active','other',0),
 ('UCRYOj4DmyxhBVrdvbsUwmAA','Optimum','Hardware','','active','other',0),
 ('UCzZYH3RHITFFL8sR6QHHUlw','Technics','Áudio e Eletrônicos','Áudio e Hi-Fi','active','other',-1),
 ('UC4Zvo2MGFsv-83wf40pG7Ig','Audio-Technica','Áudio e Eletrônicos','','active','other',-1),
 ('UCQ5FjTSC6_xFGQf4Gqk0rJA','Denon','Áudio e Eletrônicos','','active','other',-1),
 ('UC-nl8h1pLenBvb_shrsO6bA','Marantz','Áudio e Eletrônicos','Áudio e Hi-Fi','active','other',-1),
 ('UCDvcCpmng5ShgutaBPIcqAg','KEF','Áudio e Eletrônicos','Áudio e Hi-Fi','active','other',-1),
 ('UCT4u4nJ1s-oJVk7anILgJ_w','Klipsch','Áudio e Eletrônicos','Áudio e Hi-Fi','active','other',-1),
 ('UCFhMWAVkp-3T2YnwdwH0TXQ','SVS','Áudio e Eletrônicos','Home theater','active','other',-1),
 ('UCnr7fLmlMAcT-4fWOwtaDbg','Bowers & Wilkins','Áudio e Eletrônicos','Áudio e Hi-Fi','active','other',-1),
 ('UCiKPFvWsJBlucrYU8kJMkaQ','Sennheiser','Áudio e Eletrônicos','','active','other',-1),
 ('UCkgfvQDAYXh7zQiw7MDYDjg','FiiO','Áudio e Eletrônicos','','active','other',-1),
 ('UC1ROoNa0ItMOjUz_QGm9I0Q','Edifier Brasil','Áudio e Eletrônicos','','active','pt',1),
 ('UCHrYx3XN8Sq2I5sCHhqI_hQ','Sony Brasil','Áudio e Eletrônicos','','active','pt',1),
 ('UCab4TNvaOFvZTDhG5fHG-YQ','LG Brasil','Áudio e Eletrônicos','','active','pt',1),
 ('UCVfQkDXSIQwHLsaKf-kVVYQ','Samsung Brasil','Áudio e Eletrônicos','','active','pt',1)
 on conflict do nothing;
insert into public.ug_news_sources(name,language,priority) values
 ('Mundo Conectado Notícias','pt',1),
 ('Clube do Áudio e Vídeo','pt',1),
 ('Adrenaline Periféricos','pt',1),
 ('Samsung Newsroom','pt',1),
 ('Diolinux Notícias','pt',1),
 ('RTINGS','en',0),
 ('HDTVTest Notícias','en',0),
 ('Headphones.com','en',0),
 ('Audioholics Notícias','en',0),
 ('AVForums Notícias','en',0)
 on conflict do nothing;
-- Migrar apenas os antigos subfiltros, sem tocar nas escolhas de prioridade.
update public.ug_channels set area='Hardware',topic=''
 where area='Tecnologia' and topic='Hardware';
update public.ug_channels set topic='Aplicativos e softwares'
 where area='Tecnologia' and topic='Informática' and name='Código Fonte TV';
