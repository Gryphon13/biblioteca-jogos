"""Build the public news snapshot. No credentials or personal data needed."""
import concurrent.futures as futures
import datetime as dt
import email.utils
import html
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
base = Path('data/portal.json')
old = json.loads(base.read_text()) if base.exists() else {}
prior = {a['url']:a for a in old.get('items',[])}
# The publishing job restores the last edition over the checkout. Seed new
# sources even when their feed cannot be reached on the first scheduled run.
if __name__=='__main__' and os.getenv('GITHUB_ACTIONS'):
    seed=json.loads(subprocess.check_output(['git','show','HEAD:data/portal.json']))
    for item in seed['items']:
        prior.setdefault(item['url'],item)
now = dt.datetime.now(dt.timezone.utc)
def get(u):
    return subprocess.check_output(['curl','-fsSL','--proto','=https','--max-filesize','5000000','--max-time','20','--retry','1',u]).decode('utf8','replace')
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
def feed(source):
    rows=[]
    try:
        raw=get(feeds[source])
        if source=='Anthropic':
            for block in raw.split('<time>')[1:]:
                date=block.split('</time>')[0]
                link=re.search(r'<a[^>]+(?:tileLink|details-title)[^>]+href="(/news/[^"]+)"[^>]*>(.*?)</a>',block,re.S)
                if not link or any(a['url'].endswith(link[1]) for a in rows):continue
                title_html, _, description=link[2].partition('</h3>')
                title=clean(title_html)
                if not title:continue
                rows.append(dict(title=title,url='https://www.anthropic.com'+link[1],date=dt.datetime.strptime(date,'%b %d, %Y').replace(tzinfo=dt.timezone.utc).isoformat(),summary=excerpt(description,title)))
                if len(rows)>=16:break
        elif source=='The Verge':
            for item in ET.fromstring(raw).findall('{*}entry')[:16]:
                link=item.find('{*}link').get('href')
                content=item.findtext('{*}content','')
                images=re.findall(r'<img[^>]+src="(https://[^"]+)',content)
                title=clean(item.findtext('{*}title'))
                rows.append(dict(title=title,url=link,date=item.findtext('{*}published'),image=html.unescape(images[0]) if images else '',summary=excerpt(item.findtext('{*}summary') or content,title)))
        elif source=='Omelete':
            for path,body in re.findall(r'<a\s[^>]*?href="(/(?:games|filmes|series-tv|mangas-animes)/[^"]+)"([^>]*>.*?)</a>',raw,re.S):
                link='https://www.omelete.com.br'+path
                title=clean(attr(body,'alt') or attr(body,'title'))
                if not title or any(a['url']==link for a in rows):continue
                if link in prior and prior[link].get('headline') and 'summary' in prior[link]:rows.append(prior[link])
                else:
                    meta=article_meta(link)
                    date=meta.get('article:published_time')
                    if not date:continue
                    title=clean(meta.get('og:title') or title)
                    rows.append(dict(headline=True,title=title,url=link,image=meta.get('og:image',''),date=date,summary=excerpt(meta.get('og:description'),title)))
                if len(rows)>=8:break
        elif 'youtube.com' in feeds[source]:
            durations={}
            try:
                page=get('https://www.youtube.com/channel/'+feeds[source].split('=')[-1]+'/videos')
                for duration,video in re.findall(r'thumbnailBadgeViewModel":\{"text":"([0-9:]+)"[^}]{0,220}?"animationActivationTargetId":"([\w-]{11})"',page):
                    durations[video]=duration
            except Exception:pass
            for item in ET.fromstring(raw).findall('{*}entry'):
                vid=item.findtext('{*}videoId')
                title=clean(item.findtext('{*}title'))
                description=item.findtext('{*}group/{*}description')
                rows.append(dict(title=title,url='https://www.youtube.com/watch?v='+vid,
                    image='https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg',date=item.findtext('{*}published'),
                    video=True,duration=durations.get(vid,''),summary=video_excerpt(description,title)))
        else:
            for item in ET.fromstring(raw).findall('.//item'):
                link=item.findtext('link','').replace('http://','https://',1)
                title=clean(item.findtext('title'))
                if not link.startswith('https://') or not title or re.search(r'/descontos/|/deals/|/guides/',link):continue
                date=email.utils.parsedate_to_datetime(item.findtext('pubDate')).isoformat()
                images=[i.get('url') for i in item if i.tag.split('}')[-1] in ('content','enclosure','thumbnail') and i.get('url','').startswith('https://') and ('image' in i.get('type','image') or i.get('medium')=='image') and 'video' not in i.get('type','')]
                body=' '.join(i.text or '' for i in item if i.tag.split('}')[-1] in ('description','encoded'))
                images.extend(re.findall(r'<img[^>]*?src="(https://[^"]+)',body))
                image=next((i for i in images if 'tracking' not in i and 'pixel.' not in i and 'gravatar' not in i),'')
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
    except Exception as e:print(source,str(e)[:130])
    valid=[]
    for a in rows:
        try:
            date=dt.datetime.fromisoformat(a['date'].replace('Z','+00:00')).astimezone(dt.timezone.utc)
            if date>now+dt.timedelta(minutes=15):continue
            a.update(source=source,date=date.isoformat())
            valid.append(a)
        except (ValueError,TypeError):pass
    print(source,len(valid),flush=True)
    return valid

if __name__=='__main__':
    with futures.ThreadPoolExecutor(6) as pool:
        fresh=[item for batch in pool.map(feed,feeds) for item in batch]
    if len(fresh)<10:sys.exit('No usable refresh')
    for a in prior.values():
        if a['source']=='Adrenaline' and not a.get('video'):a['source']='Adrenaline Games'
    for a in fresh:
        if a.get('video') and not a.get('duration'):
            a['duration']=prior.get(a['url'],{}).get('duration','')
        if not a.get('video') and not a.get('summary'):
            a['summary']=prior.get(a['url'],{}).get('summary','')
        prior[a['url']]=a
    items=[]
    for source in feeds:
        group=sorted((a for a in prior.values() if a['source']==source),key=lambda x:x['date'],reverse=True)
        items.extend(group[:22])
    items.sort(key=lambda x:x['date'],reverse=True)
    if items!=old.get('items'):
        base.write_text(json.dumps(dict(updated=now.isoformat(),items=items),ensure_ascii=False,indent=1)+'\n')
