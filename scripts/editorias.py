"""Catálogo público. Tema, subtema, canal ou URL e identificação de fontes oficiais."""
from urllib.parse import quote_plus

sources = {}
def add(area, topic, entries, official=False):
    for name, url in entries.items():
        if url.startswith('site:'):
            query = quote_plus(url+' when:45d')
            english = name in {'JazzTimes','DownBeat','Gramophone','Classic FM','Discogs','The Vinyl Factory','Marvel','Paizo','AMD','Intel'}
            locale = 'hl=en-US&gl=US&ceid=US%3Aen' if english else 'hl=pt-BR&gl=BR&ceid=BR%3Apt-419'
            url = f'https://news.google.com/rss/search?q={query}&{locale}'
        elif url.startswith('UC'):
            url = 'https://www.youtube.com/feeds/videos.xml?channel_id='+url
        sources[name] = dict(url=url, area=area, topic=topic, official=official)

add('Música','',{
    'Rolling Stone Brasil':'https://rollingstone.com.br/feed/',
    'Rolling Stone':'https://www.rollingstone.com/music/feed/',
    'Consequence':'https://consequence.net/category/music/feed/',
    'Pitchfork':'https://pitchfork.com/feed/feed-news/rss',
    'Rick Beato':'UCJquYOG5EL82sKTfH9aMA9Q','KEXP':'UC3I2GFN_F8WudD_2jUZbojA',
    'Pitchfork TV':'UC7kI8WjpCfFoMSNDuRh_4lA','Rolling Stone TV':'UCucs1ej22g6huKteRqO8mRA'})
add('Música','Rock',{'Loudwire':'https://loudwire.com/feed/','Professor of Rock':'UCOwSCdQi9YRIVq6H2iX3qWg'})
add('Música','Metal',{'Blabbermouth':'https://blabbermouth.net/feed','Metallica':'UCbulh9WdLtEXiooRcYK7SWw'})
add('Música','Jazz',{'The Jazz Library':'UCuA8vYqCPCDSpvO2KRrKG1w','JazzTimes':'site:jazztimes.com','DownBeat':'site:downbeat.com/news'})
add('Música','Clássica',{'CONCERTO':'https://www.concerto.com.br/noticias','Gramophone':'site:gramophone.co.uk',
    'Classic FM':'site:classicfm.com/music-news','Inside the Score':'UC4ihNhN8iN9QPg2XTxiiPJw',
    'London Symphony Orchestra':'UCY1yTIi-DaxPbNtLCnwAM1g','Deutsche Grammophon':'UC34DbNyD_0t8tnOc5V38Big','Sony Classical':'UCxt3ESHv8W9Lavl3zfBkkzQ'})
add('Música','Vinil',{'The Vinyl Factory':'site:thevinylfactory.com/news','Discogs':'site:discogs.com/digs',
    'Discogs TV':'UCIJC0XjREJDO7ZTb9Nx7zfw','The Vinyl Factory TV':'UCvglmsedBnzVdWdJ1nOytpQ'})
add('Música','Áudio e Hi-Fi',{'What Hi-Fi?':'https://www.whathifi.com/feeds/all','Stereophile':'https://www.stereophile.com/rss.xml',
    'Darko Audio':'UCQIcXQ2n0sa-7CD0NtqnrrA','Audiophiliac':'UC9wBmplRUhaCi-aNrkfgeTg'})
add('Leituras','Livros',{'Quatro Cinco Um':'https://quatrocincoum.com.br/feed/','PublishNews':'https://www.publishnews.com.br/rss',
    'Ler Antes de Morrer':'UCTubbc8ei3JfOBbicSJYPfQ'})
add('Leituras','Livros',{'Antofágica':'UCV_Oh99yIfe7GqGN_HZ0OVQ','Companhia das Letras':'UCIvTDL8pbiiWZ821cWvmTsg',
    'Blog da Companhia':'https://blog.companhiadasletras.com.br/feed/','Grupo Record':'https://www.record.com.br/blogs/news.atom'},True)
add('Leituras','HQs',{'Universo HQ':'https://universohq.com/feed/','Geekness':'UCmGdvrPLNsKHWIgS5LzDT-w','Pipoca & Nanquim':'UCcq1Xu3SKcwE1CpzGi-N68g'})
add('Leituras','HQs',{'Marvel':'site:marvel.com/articles/comics','DC':'https://www.dc.com/blog','Panini':'site:panini.com.br/blog'},True)
add('Leituras','Mangás',{'Biblioteca Brasileira de Mangás':'https://blogbbm.com/feed/'})
add('Leituras','Mangás',{'JBC':'https://editorajbc.com.br/feed/','NewPOP':'https://www.newpop.com.br/feed/'},True)
add('Tela','Animes',{'Crunchyroll':'site:www.crunchyroll.com/pt-br/news','Anime News Network':'https://www.animenewsnetwork.com/news/rss.xml',
    'MyAnimeList':'https://myanimelist.net/rss/news.xml','Crunchyroll Brasil':'UCVc-JLY3Db6-O48y7TS4N7Q','Gigguk':'UC7dF9qfBMXrSlaaFFDvV_Yg'})
add('Tela','Cinema',{'Variety':'https://variety.com/v/film/feed/','AdoroCinema':'site:adorocinema.com/noticias/filmes',
    'Cinema com Rapadura':'UCurl4RJpmlVmUJUiTWyGWAA','EntrePlanos':'UCZq_CYXRoRjKqidapMPujaQ'})
add('Tela','Séries',{'Deadline':'https://deadline.com/v/tv/feed/'})
add('Tela','',{'Omelete':'https://www.omelete.com.br/sitemap-news.xml','Collider':'https://collider.com/feed/',
    'PeeWee':'UCferfyAeOJAjS9GoI4td6gg','Omelete TV':'UCaSAM5kna2KyX-uVLSGr8PQ','Marvel Entertainment':'UCvC4D8onUfXzvjTOM-dBfEA'})
add('Mesa','Board games',{'Ludopedia':'site:ludopedia.com.br/topico/ (lançamento OR análise OR novidades OR anuncia)',
    'BoardGameGeek':'UC3kCMqa1tEnlPyt0fvFUS0A','Tabletop Gaming News':'https://www.tabletopgamingnews.com/feed/',
    'Covil dos Jogos':'UC2X22MnKPeLn2fxl-eVnrTA','The Dice Tower':'UCiwBbXQlljGjKtKhcdMliRA','Shut Up & Sit Down':'UCyRhIGDUKdIOw07Pd8pHxCw'})
add('Mesa','Board games',{'Devir':'https://devir.com.br/feed/','Devir TV':'UCtCdBRZDibbHLPOODwrCDfg',
    'Galápagos':'site:galapagosjogos.com.br/blogs','Meeple BR':'https://meeplebr.com/feed/'},True)
add('Mesa','RPG',{'Formação Fireball':'UCbBZVgrtHSVtU1rAt2Dv60Q','Critical Role':'UCpXBGqwsBkpvcYjsJBQ7LEQ',
    'EN World':'https://www.enworld.org/ewr-porta/index.rss'})
add('Mesa','RPG',{'Jambô':'site:jamboeditora.com.br (Tormenta OR RPG) -loja','Jambô Editora':'UCs5YmJw0bNinbxBjNjTjZ_w','Paizo':'site:paizo.com (blog OR announces) -forum'},True)
add('Mesa','D&D',{'D&D Beyond':'https://www.dndbeyond.com/posts','Dungeons & Dragons':'UCi-PULMg2eD_v5AO0PlW4sg'},True)
add('Mesa','Magic',{'Wizards of the Coast':'site:magic.wizards.com/pt-br/news','Magic: The Gathering':'UC8ZGymAvfP97qJabgqUkz4A'},True)
add('Mesa','TCG',{'Pokémon':'site:pokemon.com cartas Pokémon'},True)
add('Mesa','TCG',{'LigaMagic TV':'UCvkesy3VULcyjZ2r4me6_7A'})
add('Games','Nintendo',{'Nintendo':'site:www.nintendo.com/pt-br/whatsnew'},True)
add('Tecnologia','Apple',{'Apple Newsroom':'https://www.apple.com/br/newsroom/rss-feed.rss'},True)
add('Hardware','',{'NVIDIA':'https://blog.nvidia.com.br/feed/','Intel':'https://www.intc.com/news-events/press-releases/rss','AMD':'https://ir.amd.com/news-events/press-releases/rss',
    'NVIDIA GeForce':'UCL-g3eGJi1omSDSz48AML-g','Intel TV':'UCk7SjrXVXAj8m8BLgzh6dGA','AMD TV':'UCHQDjDDW8w2RieO-IuqYlyg'},True)

add('Música','Vinil',{'Analog Planet':'https://www.analogplanet.com/rss.xml'})
add('Tela','Animes',{'JBox':'https://www.jbox.com.br/feed/'})
add('Leituras','Mangás',{'JBC TV':'UCzEGA09MO7MjI26axVq265g','VIZ Media':'UCV1da9peoqEwqr45bpTJsbQ'},True)
add('Leituras','Mangás',{'Big Bang Mangás':'UCc9eCNZHjeX-9KnBfYYPcLg'})

# Colecionismo. Os canais editáveis vêm de ug_channels, estes também são oficiais.
add('Colecionismo','Estátuas',{'Iron Studios':'https://ironstudios.com.br/blogs/news.atom'},True)
add('Colecionismo','',{'Sala de Justiça':'https://www.saladejustica-br.com.br/feeds/posts/default?alt=rss'})
add('Colecionismo','',{'Blog de Brinquedo':'https://blogdebrinquedo.com.br/feed/'})
add('Colecionismo','Estátuas',{'Prime 1 Studio':'https://www.prime1studio.com/news'},True)
add('Colecionismo','Estátuas',{'Tsume Art':'https://www.tsume-art.com/en/blog'},True)
add('Colecionismo','Estátuas',{'XM Studios':'https://xm-studios.com/'},True)
add('Colecionismo','',{'Sideshow':'https://news.google.com/rss/search?q=site%3Asideshow.com%2Fblog%20(statue%20OR%20collectible%20OR%20figures)%20when%3A90d&hl=en-US&gl=US&ceid=US%3Aen'},True)
add('Colecionismo','Action figures',{'Hot Toys':'https://news.google.com/rss/search?q=site%3Ahottoys.com.hk%20(figure%20OR%20collectibles)%20when%3A90d&hl=en-US&gl=US&ceid=US%3Aen'},True)
add('Colecionismo','',{'Kotobukiya':'https://news.google.com/rss/search?q=site%3Akotobukiya.co.jp%2Fen%20(figure%20OR%20statue)%20when%3A90d&hl=en-US&gl=US&ceid=US%3Aen'},True)
add('Colecionismo','Action figures',{'Marvel Toy News':'https://marveltoynews.com/feed/'})
add('Colecionismo','Action figures',{'Action Figure Insider':'https://www.actionfigureinsider.com/feed/'})
add('Colecionismo','Customs e pintura',{'Tale of Painters':'https://taleofpainters.com/feed/'})
add('Colecionismo','Estátuas',{'Iron Studios Brasil':'UCWZVRpMIGL0KrFpR58TvwMw'},True)
add('Colecionismo','',{'Sideshow Collectibles':'UCIGYA3zezAqaGArFnogZpLA'},True)
add('Colecionismo','Estátuas',{'Prime 1 Studio TV':'UCqmN99YXh_7QDhuRgrVY2XQ'},True)
add('Colecionismo','Action figures',{'Hot Toys Official':'UCKrLbNdzAHs20tjNxLHcfZQ'},True)
add('Colecionismo','',{'Kotobukiya TV':'UCXqa0QI6FU-09gkU40dQALw'},True)
add('Colecionismo','Estátuas',{'Tsume Art TV':'UCWJXX7aDT9tSAV8e__IsH9w'},True)

# Equipamentos. Os vídeos seguem as escolhas e as pausas da Curadoria.
add('Hardware','',{'Adrenaline Periféricos':'https://www.adrenaline.com.br/perifericos/feed/'})
add('Tecnologia','',{'Diolinux Notícias':'https://diolinux.com.br/feed',
    'Mundo Conectado Notícias':'https://www.mundoconectado.com.br/feed/'})
add('Áudio e Eletrônicos','Áudio e Hi-Fi',{'Clube do Áudio e Vídeo':'https://avmag.com.br/feed/'})
add('Áudio e Eletrônicos','',{'Samsung Newsroom':'https://news.samsung.com/br/feed'},True)
add('Áudio e Eletrônicos','',{
    'Technics':'UCzZYH3RHITFFL8sR6QHHUlw',
    'Audio-Technica':'UC4Zvo2MGFsv-83wf40pG7Ig',
    'Denon':'UCQ5FjTSC6_xFGQf4Gqk0rJA',
    'Marantz':'UC-nl8h1pLenBvb_shrsO6bA',
    'KEF':'UCDvcCpmng5ShgutaBPIcqAg',
    'Klipsch':'UCT4u4nJ1s-oJVk7anILgJ_w',
    'SVS':'UCFhMWAVkp-3T2YnwdwH0TXQ',
    'Bowers & Wilkins':'UCnr7fLmlMAcT-4fWOwtaDbg',
    'Sennheiser':'UCiKPFvWsJBlucrYU8kJMkaQ',
    'FiiO':'UCkgfvQDAYXh7zQiw7MDYDjg',
    'Edifier Brasil':'UC1ROoNa0ItMOjUz_QGm9I0Q',
    'Sony Brasil':'UCHrYx3XN8Sq2I5sCHhqI_hQ',
    'LG Brasil':'UCab4TNvaOFvZTDhG5fHG-YQ',
    'Samsung Brasil':'UCVfQkDXSIQwHLsaKf-kVVYQ',
},True)
equipment_news={
    'RTINGS':('rtings.com','Hardware',''),
    'HDTVTest Notícias':('hdtvtest.co.uk','Áudio e Eletrônicos','TVs e projetores'),
    'Headphones.com':('headphones.com/blogs','Áudio e Eletrônicos','Fones de ouvido'),
    'Audioholics Notícias':('audioholics.com -site:forums.audioholics.com','Áudio e Eletrônicos','Home theater'),
    'AVForums Notícias':('avforums.com/reviews','Áudio e Eletrônicos','')
}
for name,(site,area,topic) in equipment_news.items():
    query=quote_plus('site:'+site+' when:90d')
    add(area,topic,{name:f'https://news.google.com/rss/search?q={query}&hl=en-US&gl=US&ceid=US%3Aen'})

# Sem canal editorial utilizável. Preservar referências e configurações da Curadoria.
paused_news = {'Galápagos', 'Panini', 'The Vinyl Factory'}
