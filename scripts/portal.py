"""Build the public news snapshot. No credentials or personal data needed."""
from editorias import sources, paused_news
import colecionismo
import concurrent.futures as futures
import datetime as dt
import email.utils
import gzip
import html
import io
import json
import os
import re
import subprocess
import sys
import urllib.parse as url
import xml.etree.ElementTree as ET
from pathlib import Path
from html.parser import HTMLParser

feeds = {
    'Outer Space':'https://www.outerspace.com.br/feed/',
    'IGN Brasil':'https://br.ign.com/feed.xml',
    'IGN':'https://feeds.feedburner.com/ign/games-all',
    'GameSpot':'https://www.gamespot.com/feeds/news/',
    'Nintendo Life':'https://www.nintendolife.com/feeds/latest',
    'PC Gamer':'https://www.pcgamer.com/rss/',
    'Pocket Gamer':'https://www.pocketgamer.com/rss/',
    'PlayStation Blog':'https://blog.br.playstation.com/feed/',
    'Xbox Wire':'https://news.xbox.com/pt-br/feed/',
    'Adrenaline':'https://www.adrenaline.com.br/games/feed/',
    'Eurogamer':'https://www.eurogamer.pt/feed',
    'VGC':'https://www.videogameschronicle.com/feed/',
    'Gematsu':'https://www.gematsu.com/feed',
    'Omelete':'https://www.omelete.com.br/games',
    'Nautilus':'https://www.youtube.com/feeds/videos.xml?channel_id=UC4LewKZKQecmfRbHI1Rzh5A',
    'Digital Foundry':'https://www.youtube.com/feeds/videos.xml?channel_id=UC9PBzalIcEQCsiIkq36PyUA',
    'GameSpot Reviews':'https://www.gamespot.com/feeds/reviews/'
}
channels = {
    'ViktorKav':'UCTHZK1x5rW-fv_VYieYhYPQ',
    'Canaltech':'UC_bXJnsgwOqEPA_-6N6faKw',
    'Adrenaline':'UCGH4Wx-WL10iB4ZAdewkuDw',
    'Loop Infinito':'UCCbD39MVnMsTLGxsHLnOKlg',
    'Filipe Deschamps':'UCU5JicSrEM5A63jkJ2QvGYw',
    'The Enemy':'UCHCcdjkFeWndu5UixT1xswQ',
    'Gameranx':'UCNvzD7Z-g64bPXxGzaQaa4g',
    'Matt Wolfe':'UChpleBmo18P08aKCIgti38g'
}
feeds['Adrenaline Games']=feeds.pop('Adrenaline')
feeds.update({
    'Canaltech Notícias':'https://canaltech.com.br/rss/',
    'Tecnoblog':'https://tecnoblog.net/feed/',
    'Adrenaline Hardware':'https://www.adrenaline.com.br/hardware/feed/',
    'MacMagazine':'https://macmagazine.com.br/feed/',
    'The Verge':'https://www.theverge.com/rss/index.xml',
    'Ars Technica':'https://feeds.arstechnica.com/arstechnica/index',
    'TechPowerUp':'https://www.techpowerup.com/rss/news',
    'Tom’s Hardware':'https://www.tomshardware.com/feeds/all',
    'MIT Technology Review':'https://www.technologyreview.com/topic/artificial-intelligence/feed/',
    'TechCrunch':'https://techcrunch.com/category/artificial-intelligence/feed/',
    'OpenAI':'https://openai.com/news/rss.xml',
    'Google DeepMind':'https://deepmind.google/blog/rss.xml',
    'Anthropic':'https://www.anthropic.com/news',
})
feeds.update({name:'https://www.youtube.com/feeds/videos.xml?channel_id='+cid for name,cid in channels.items()})
feeds.update({k:v['url'] for k,v in sources.items()})
base = Path('data/portal.json')
old = json.loads(base.read_text()) if base.exists() else {}
prior = {a['url']:a for a in old.get('items',[])}
xm_seen = dict(old.get('xm_seen',{}))
# The publishing job restores the last edition over the checkout. Seed new
# sources even when their feed cannot be reached on the first scheduled run.
if __name__=='__main__' and os.getenv('GITHUB_ACTIONS'):
    seed=json.loads(subprocess.check_output(['git','show','HEAD:data/portal.json']))
    for item in seed['items']:
        prior.setdefault(item['url'],item)
now = dt.datetime.now(dt.timezone.utc)
DEEPMIND_RETRY = feeds['Google DeepMind'] + '?hl=en'
ENWORLD_HOME = 'https://www.enworld.org/'
AVMAG = 'Clube do Áudio e Vídeo'
AVMAG_SEARCH = 'https://news.google.com/rss/search?q=site%3Aavmag.com.br+when%3A100d&hl=pt-BR&gl=BR&ceid=BR%3Apt-419'
MAX_FEED_BYTES = 5_000_000
PC_GAMER_BYTES = 8_000_000  # O RSS completo ultrapassou 5 MB em dezembro de 2026.

def get(u):
    limit = PC_GAMER_BYTES if u == feeds['PC Gamer'] else MAX_FEED_BYTES
    options = ['--compressed'] if u in (feeds['Google DeepMind'], DEEPMIND_RETRY, feeds['EN World'], ENWORLD_HOME) else []
    data = subprocess.check_output(['curl','-fsSL',*options,'--proto','=https','--max-filesize',
                                    str(limit),'--max-time','45' if limit == PC_GAMER_BYTES else '20','--retry','1',u])
    # Some caches serve gzip without declaring the content encoding.
    if data.startswith(b'\x1f\x8b'):
        with gzip.GzipFile(fileobj=io.BytesIO(data)) as stream:
            data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError('Resposta acima do limite de tamanho')
    return data.decode('utf8','replace')
def clean(t):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', t or '')).split())[:220]

class ExcerptText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.ignored = None

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'figure'):
            self.ignored = tag
        if tag in ('p', 'div', 'li', 'br'):
            self.parts.append(' ')

    def handle_endtag(self, tag):
        if tag == self.ignored:
            self.ignored = None
        if tag in ('p', 'div', 'li'):
            self.parts.append(' ')

    def handle_data(self, data):
        if self.ignored is None:
            self.parts.append(data)

def excerpt(raw, title):
    parser = ExcerptText()
    parser.feed(raw or '')
    body = ' '.join(''.join(parser.parts).split())
    body = re.split(r'(?:Leia (?:mais|também)|Continue reading|Read more|The post|O post|A postagem)\b', body, maxsplit=1, flags=re.I)[0].strip()
    normalize = lambda value: re.sub(r'[^\w]+', ' ', value.casefold()).strip()
    headline = normalize(title)
    normalized_body = normalize(body)
    if not headline or not normalized_body or normalized_body == headline:
        return ''
    if normalized_body.startswith(headline + ' ') and len(normalized_body.split()) - len(headline.split()) < 5:
        return ''
    words = body.split()
    if len(words) > 22 or len(body) > 170:
        sample = ' '.join(words[:22])
        if len(sample) > 170:
            sample = sample[:170].rsplit(' ', 1)[0]
        return sample.rstrip(' ,.;:–—…') + '…'
    return body

VIDEO_PROMO = re.compile(
    r'^[\W_]*(?:https?://|#|(?:clique|acesse|inscreva-se|siga|apoie|participe|baixe|'
    r'use o cupom|cupom|links? (?:do|da|de|para)|meu primeiro curso|conheça o launchpad|'
    r'encontre o melhor preço|estamos com uma parceria|e também nos nossos canais|'
    r'check out|subscribe|follow us|support us|join our|sharing the latest news|'
    r'patreon|discord|newsletter|redes sociais)\b)|'
    r'\b(?:sponsoring|sponsored by|supporter program|fan-exclusive|canal de divulgação|'
    r'roteiro e a apresentação|thumb(?:nail)? (?:é|by)|windows \d+ pro oem key|'
    r'(?:noss[oa]|my|our) (?:link|cupom|newsletter))\b',
    re.I,
)

def video_excerpt(description, title):
    for line in (description or '').splitlines()[:24]:
        text = clean(re.split(r'https?://', line, maxsplit=1)[0])
        if len(text.split()) < 8 or VIDEO_PROMO.search(line):
            continue
        summary = excerpt(text, title)
        if summary:
            return summary
    return ''
def attr(s,k):
    m=re.search(r'''\b'''+k+r'''=["']([^"']+)''',s,re.I)
    return html.unescape(m[1]) if m else ''
def article_meta(u):
    head=get(u).split('</head>')[0]
    return {attr(i,'property'):attr(i,'content') for i in re.findall('<meta [^>]+>',head,re.I)}
failures=set()
alternates=set()
JBC_SEARCH=('https://news.google.com/rss/search?q=site%3Aeditorajbc.com.br+when%3A45d'
            '&hl=pt-BR&gl=BR&ceid=BR%3Apt-419')

def jbc_article(item,link,title):
    origin=item.find('source')
    if origin is None:return False
    publisher=url.urlsplit(origin.get('url','')).hostname
    return (publisher in ('editorajbc.com.br','www.editorajbc.com.br')
            and link.startswith('https://news.google.com/rss/articles/')
            and not re.search(r'^Blog Banzai JBC|^Mangá .* - Mangás JBC| #\d+$',title,re.I))

def enworld_frontpage(raw):
    # Articles and forum discussions both use /threads/. Only take editorial cards.
    seen=set()
    for card in raw.split('class="porta-article-item')[1:]:
        header=re.search(r'<a\b[^>]*class="porta-article-header"[^>]*>',card)
        stamp=re.search(r'<time\b[^>]*>',card)
        if not header or not stamp:continue
        link=url.urljoin(ENWORLD_HOME,attr(header[0],'href'))
        if not link.startswith(ENWORLD_HOME+'threads/') or link in seen:continue
        title=re.search(r'<big>\s*<b>(.*?)</b>\s*</big>',card,re.S)
        if not title or not clean(title[1]):continue
        try:date=dt.datetime.strptime(attr(stamp[0],'datetime'),'%Y-%m-%dT%H:%M:%S%z')
        except ValueError:continue
        image=re.search(r"""background-image:\s*url\(['"]?(https://www\.enworld\.org/ewr-porta/attachments/[^'"\s)]+)""",card)
        seen.add(link)
        yield dict(title=clean(title[1]),url=link,date=date.isoformat(),
                   image=image[1] if image else prior.get(link,{}).get('image',''))
        if len(seen)>=16:break

def feed(source,backup=False):
    rows=[]
    try:
        address=feeds[source]
        if backup and source=='Google DeepMind':
            address=DEEPMIND_RETRY
        elif backup and source==AVMAG:
            address=AVMAG_SEARCH
        elif backup and source=='EN World':
            address=ENWORLD_HOME
        elif backup:
            address=JBC_SEARCH if source=='JBC' else 'https://news.google.com/rss/search?q=site%3Ataleofpainters.com+when%3A90d&hl=en-US&gl=US&ceid=US%3Aen'
        raw=get(address).lstrip(' \ufeff\r\n\t')
        if source=='EN World' and backup:
            rows=list(enworld_frontpage(raw))
        elif source in ('Prime 1 Studio','Tsume Art','XM Studios'):
            rows=colecionismo.makers(source,raw,feeds[source],clean,xm_seen,now)
        elif source=='Anthropic':
            for block in raw.split('<time>')[1:]:
                date=block.split('</time>')[0]
                link=re.search(r'<a[^>]+(?:tileLink|details-title)[^>]+href="(/news/[^"]+)"[^>]*>(.*?)</a>',block,re.S)
                if not link or any(a['url'].endswith(link[1]) for a in rows):continue
                title_html, _, description=link[2].partition('</h3>')
                title=clean(title_html)
                if not title:continue
                rows.append(dict(title=title,url='https://www.anthropic.com'+link[1],date=dt.datetime.strptime(date,'%b %d, %Y').replace(tzinfo=dt.timezone.utc).isoformat(),summary=excerpt(description,title)))
                if len(rows)>=16:break
        elif source=='D&D Beyond':
            for block in raw.split('<div class="post-excerpt">')[1:16]:
                link=re.search(r'post-excerpt__title">\s*<a href="(.*?)">(.*?)</a>',block,re.S)
                epoch=attr(block,'data-epoch')
                if not link or not epoch:continue
                image=re.search(r'(?:url\(|src=")(https://www.dndbeyond.com/[^\s")]+)',block)
                rows.append(dict(title=clean(link[2]),url=link[1].replace('http:','https:'),image=image[1] if image else '',date=dt.datetime.fromtimestamp(int(epoch),dt.timezone.utc).isoformat()))
        elif source=='DC':
            for path,date,name in re.findall(r'href="(/blog/(\d{4}-\d\d-\d\d)/[^"]+)"[^>]+aria-label="([^"]+)"',raw)[:14]:
                rows.append(dict(title=clean(name),url='https://www.dc.com'+path,date=date+'T00:00:00Z'))
        elif source=='CONCERTO':
            for block in raw.split('class="views-row"')[1:]:
                title=re.search(r'<a href="(/noticias/[^"]+)"[^>]*>([^<]+)</a>',block)
                date=re.search(r'content-date">([\d/]+)',block)
                image=re.search(r'src="(/sites/[^"]+)"',block)
                if not title or not date:continue
                rows.append(dict(title=clean(title[2]),url='https://www.concerto.com.br'+title[1],image='https://www.concerto.com.br'+image[1] if image else '',date=dt.datetime.strptime(date[1],'%d/%m/%Y').isoformat()+'Z'))
        elif source in ('The Verge','Apple Newsroom','Iron Studios','Grupo Record'):
            for item in ET.fromstring(raw).findall('{*}entry')[:16]:
                link=item.find('{*}link').get('href')
                content=item.findtext('{*}content','')
                images=re.findall(r'<img[^>]+src="(https://[^"]+)',content)
                title=clean(item.findtext('{*}title'))
                rows.append(dict(title=title,url=link,date=item.findtext('{*}published') or item.findtext('{*}updated'),image=html.unescape(images[0]) if images else '',summary=excerpt(item.findtext('{*}summary') or content,title)))
        elif source=='Omelete':
            for entry in ET.fromstring(raw).findall('{*}url')[:30]:
                link=entry.findtext('{*}loc','')
                if not link.startswith('https://www.omelete.com.br/'):continue
                rows.append(dict(url=link,title=clean(entry.findtext('.//{*}title')),image=entry.findtext('{*}image/{*}loc',''),date=entry.findtext('.//{*}publication_date')))
        else:
            root=ET.fromstring(raw)
            if source=='EN World' and root.findtext('channel/link','').rstrip('/')!=ENWORLD_HOME.rstrip('/'):
                raise ValueError('Canal diferente da página editorial da EN World')
            for item in root.findall('.//item'):
                link=item.findtext('link','').replace('http://','https://',1)
                if source==AVMAG:
                    publisher=item.find('source')
                    original=publisher.get('url','') if backup and publisher is not None else link
                    if url.urlsplit(original).hostname not in ('avmag.com.br','www.avmag.com.br'):continue
                    if backup and url.urlsplit(link).hostname!='news.google.com':continue
                if source=='EN World' and not link.startswith(ENWORLD_HOME+'threads/'):continue
                if source=='Google DeepMind' and not link.startswith(('https://deepmind.google/blog/','https://blog.google/')):continue
                title=clean(item.findtext('title'))
                if not link.startswith('https://') or not title or re.search(r'/descontos/|/deals/|/guides/',link):continue
                try:date=email.utils.parsedate_to_datetime(item.findtext('pubDate')).isoformat()
                except (TypeError,ValueError):
                    if source not in ('Analog Planet','Stereophile'):continue
                    date=dt.datetime.strptime(item.findtext('pubDate'),'%b %d, %Y').replace(tzinfo=dt.timezone.utc).isoformat()
                if source=='JBC' and backup and (not jbc_article(item,link,title.rsplit(' - ',1)[0]) or date<(now-dt.timedelta(days=45)).isoformat()):continue
                if source=='Tale of Painters' and backup and not colecionismo.from_maker(source,item):continue
                if 'news.google.com/' in link:
                    domain={'Gramophone':'gramophone.co.uk','Paizo':'paizo.com','Pokémon':'pokemon.com'}.get(source)
                    if domain:
                        publisher=item.find('source')
                        host=url.urlsplit(publisher.get('url','')).hostname if publisher is not None else ''
                        if not host or not (host==domain or host.endswith('.'+domain)):continue
                        if re.match(r'^(?:forums?|all news|archive|products?)\b',title,re.I):continue
                        if source=='Pokémon' and not re.search(r'cartas|estampas|tcg',title,re.I):continue
                    if source in colecionismo.DOMAINS and not colecionismo.from_maker(source,item):continue
                    title=title.rsplit(' - ',1)[0]
                    if title.lower()=='untitled' or title.startswith(('- ','Fórum |')):continue
                    if re.search(r'política de privacidade|termos de uso|leilão|compre agora|frete grátis|loja oficial',title,re.I):continue
                    rows.append(dict(title=title,url=link,date=date))
                    continue
                images=[i.get('url') for i in item if i.tag.split('}')[-1] in ('content','enclosure','thumbnail') and i.get('url','').startswith('https://') and ('image' in i.get('type','image') or i.get('medium')=='image') and 'video' not in i.get('type','')]
                body=' '.join(i.text or '' for i in item if i.tag.split('}')[-1] in ('description','encoded'))
                images.extend(re.findall(r'<img[^>]*?src="(https://[^"]+)',body))
                image=next((i for i in images if 'tracking' not in i and 'pixel.' not in i and 'gravatar' not in i and '/emoji/' not in i),'')
                summary=excerpt(item.findtext('description') or next((i.text for i in item if i.tag.endswith('}encoded')), ''),title)
                if source=='Outer Space' and (not image or not summary):
                    image=image or prior.get(link,{}).get('image','')
                    summary=summary or prior.get(link,{}).get('summary','')
                    if (not image or not summary) and len(rows)<5:
                        try:
                            meta=article_meta(link)
                            image=image or meta.get('og:image','')
                            summary=summary or excerpt(meta.get('og:description'),title)
                        except Exception:pass
                tags=' '.join(clean(i.text) for i in item.findall('category'))[:240]
                rows.append(dict(title=title,url=link,image=html.unescape(image),date=date,tags=tags,summary=summary))
                if len(rows)>=16:break
    except Exception as e:
        if source not in ('JBC','Tale of Painters','Google DeepMind','EN World',AVMAG) or backup:failures.add(source)
        print(source,str(e)[:130])
    valid=[]
    for a in rows:
        try:
            date=dt.datetime.fromisoformat(a['date'].replace('Z','+00:00')).astimezone(dt.timezone.utc)
            if date>now+dt.timedelta(minutes=15) or not a.get('title') or not a.get('url','').startswith('https://'):continue
            if not colecionismo.relevant(source,a['title']):continue
            if source=='Iron Studios' and not a.get('image') and a['url'].startswith('https://ironstudios.com.br/blogs/news/') and len(valid)<4:
                a['image']=prior.get(a['url'],{}).get('image','')
                if not a['image']:
                    try:a['image']=article_meta(a['url']).get('og:image','')
                    except Exception:pass
            if source in sources:
                a.update({k:v for k,v in sources[source].items() if k!='url' and v})
                if source=='Omelete':
                    section=a['url'].split('/')[3]
                    a['area']={'games':'Games','musica':'Música','quadrinhos':'Leituras'}.get(section,'Tela')
                    a['topic']={'filmes':'Cinema','series-tv':'Séries','mangas-animes':'Animes','quadrinhos':'HQs'}.get(section,'')
            if source in ('PlayStation Blog','Xbox Wire','OpenAI','Google DeepMind','Anthropic'):a['official']=True
            a.update(source=source,date=date.isoformat())
            valid.append(a)
        except (ValueError,TypeError,AttributeError):pass
    if source=='PC Gamer' and not valid:
        failures.add(source)
    if source in ('Google DeepMind','EN World'):
        if not valid and not backup:
            print(source,'RSS sem itens válidos, tentando outra consulta ao site oficial')
            return feed(source,backup=True)
        if not valid:failures.add(source)
        elif backup:alternates.add(source)
    if source in ('JBC','Tale of Painters',AVMAG):
        if source=='Tale of Painters' and not valid and not backup:
            try:
                for item in json.loads(get('https://taleofpainters.com/wp-json/wp/v2/posts?per_page=10&_fields=title,link,date_gmt,excerpt')):
                    if not item['link'].startswith('https://taleofpainters.com/'):continue
                    title=clean(item['title']['rendered'])
                    published=dt.datetime.fromisoformat(item['date_gmt']).replace(tzinfo=dt.timezone.utc)
                    if title and published<=now:
                        valid.append(dict(source=source,title=title,url=item['link'],date=published.isoformat(),
                            area='Colecionismo',topic=sources[source]['topic'],summary=excerpt(item['excerpt']['rendered'],title)))
                if valid:alternates.add(source)
            except (KeyError,ValueError,TypeError,OSError,subprocess.SubprocessError):pass
        if not valid and not backup:
            print(source,'feed indisponível, consultando Google Notícias')
            return feed(source,backup=True)
        if not valid:failures.add(source)
        elif backup:alternates.add(source)
    print(source,len(valid),flush=True)
    return valid

if __name__=='__main__':
    from videos import collect
    from videoteca import active,merge_archive
    try:
        config=active()
    except Exception as exc:
        print('::warning::Mantendo configuração da edição anterior',type(exc).__name__)
        config=old.get('channels')
        if config is None:raise
    feeds={s:u for s,u in feeds.items() if 'youtube.com' not in u}
    channels={}
    for s,c in config.items():
        if s in feeds:continue
        channels[s]='https://www.youtube.com/feeds/videos.xml?channel_id='+c['channel']
        sources[s]=dict(area=c['area'],topic=c['topic'],official=sources.get(s,{}).get('official',False))
    feeds.update(channels)
    with futures.ThreadPoolExecutor(8) as pool:
        news=pool.map(feed,[s for s in feeds if s not in channels and s not in paused_news])
        videos,errors,recovered,inactive=collect(channels,prior,now,clean,video_excerpt)
        fresh=[item for batch in news for item in batch]
    failures.update(errors)
    for source,rows in videos.items():
        for row in rows:
            row.update({k:v for k,v in sources.get(source,{}).items() if k!='url' and v})
            fresh.append(dict(row,source=source))
    if len(fresh)<10:sys.exit('No usable refresh')
    for a in prior.values():
        if a['source']=='Adrenaline' and not a.get('video'):a['source']='Adrenaline Games'
    for a in fresh:
        if a.get('video') and not a.get('duration'):
            a['duration']=prior.get(a['url'],{}).get('duration','')
        if not a.get('video') and not a.get('summary'):
            a['summary']=prior.get(a['url'],{}).get('summary','')
        prior[a['url']]=a
    merge_archive(prior,config)
    for source,c in config.items():
        c['latest']=max((a['date'] for a in prior.values() if a.get('video') and a['source']==source),default=old.get('channels',{}).get(source,{}).get('latest'))
    items=[]
    for source in feeds:
        group=sorted((a for a in prior.values() if a['source']==source),key=lambda x:x['date'],reverse=True)
        group=[a for a in group if a['title'].lower()!='untitled' and not a['title'].startswith(('- ','Fórum |')) and a['date']>=(now-dt.timedelta(days=120)).isoformat()]
        unique={}
        for a in group:
            title=a['title'].casefold()
            if 'news.google.com/' in a['url'] and re.search(r'^busca:|archives? [-–] page|archives?$|^downbeat news$|^tributes & obituaries|^artigos e notícias|busca de cards',title):continue
            if source=='EN World' and a.get('tags')=='Tabletop General':continue
            if source in ('JBC',AVMAG) and url.urlsplit(a['url']).hostname in ('editorajbc.com.br','www.editorajbc.com.br','avmag.com.br','www.avmag.com.br') and title in unique and 'news.google.com/' in unique[title]['url']:
                unique[title]=a
            unique.setdefault(title,a)
        group=list(unique.values())
        if source in channels:
            c=config[source]
            group=[a for a in group if (not a.get('live') or c['lives']) and (not a.get('short') or c['shorts'])]
            items.extend([a for a in group if not a.get('short')][:15])
            items.extend([a for a in group if a.get('short')][:8])
        else:
            items.extend(group[:10 if source in sources else 18])
    items.sort(key=lambda x:x['date'],reverse=True)
    if items!=old.get('items') or config!=old.get('channels') or xm_seen!=old.get('xm_seen',{}):
        base.write_text(json.dumps(dict(updated=now.isoformat(),items=items,channels=config,xm_seen=xm_seen,checks=old.get("checks",{})),ensure_ascii=False,separators=(',',':'))+'\n')

    from saude import record
    for video,name in [(False,'news'),(True,'video')]:
        group={k for k,v in feeds.items() if ('youtube.com' in v)==video}
        if not video:group-=paused_news
        # Notícias antigas descartadas do portal não contam como itens válidos.
        results=[a for a in (fresh if video else items) if a['source'] in group]
        record(name,len(results),failed=group & failures,empty=group-failures-{a['source'] for a in results},
               ok=bool(results) if video else bool(group-failures),fallback=group & alternates,
               recovered=recovered if video else (),inactive=inactive if video else paused_news)
