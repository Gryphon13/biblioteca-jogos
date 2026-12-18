"""Build the public news snapshot. No credentials or personal data needed."""
import concurrent.futures as futures
import datetime as dt
import email.utils
import html
import json
import re
import subprocess
import sys
import urllib.parse as url
import xml.etree.ElementTree as ET
from pathlib import Path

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
base = Path('data/portal.json')
old = json.loads(base.read_text()) if base.exists() else {}
prior = {a['url']:a for a in old.get('items',[])}
now = dt.datetime.now(dt.timezone.utc)
def get(u):
    return subprocess.check_output(['curl','-fsSL','--proto','=https','--max-filesize','5000000','--max-time','20','--retry','1',u]).decode('utf8','replace')
def clean(t):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', t or '')).split())[:220]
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
        if source=='Omelete':
            for path,body in re.findall(r'<a\s[^>]*?href="(/(?:games|filmes|series-tv|mangas-animes)/[^"]+)"([^>]*>.*?)</a>',raw,re.S):
                link='https://www.omelete.com.br'+path
                title=clean(attr(body,'alt') or attr(body,'title'))
                if not title or any(a['url']==link for a in rows):continue
                if link in prior and prior[link].get('headline'):rows.append(prior[link])
                else:
                    meta=article_meta(link)
                    date=meta.get('article:published_time')
                    if not date:continue
                    rows.append(dict(headline=True,title=clean(meta.get('og:title') or title),url=link,image=meta.get('og:image',''),date=date))
                if len(rows)>=8:break
        elif 'youtube.com' in feeds[source]:
            for item in ET.fromstring(raw).findall('{*}entry'):
                vid=item.findtext('{*}videoId')
                rows.append(dict(title=clean(item.findtext('{*}title')),url='https://www.youtube.com/watch?v='+vid,
                    image='https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg',date=item.findtext('{*}published'),video=True))
        else:
            for item in ET.fromstring(raw).findall('.//item'):
                link=item.findtext('link','').replace('http://','https://',1)
                title=clean(item.findtext('title'))
                if not link.startswith('https://') or not title or re.search(r'/descontos/|/deals/|/guides/',link):continue
                date=email.utils.parsedate_to_datetime(item.findtext('pubDate')).isoformat()
                images=[i.get('url') for i in item if i.tag.split('}')[-1] in ('content','enclosure','thumbnail') and i.get('url','').startswith('https://') and 'video' not in i.get('type','')]
                body=' '.join(i.text or '' for i in item if i.tag.split('}')[-1] in ('description','encoded'))
                images.extend(re.findall(r'<img[^>]*?src="(https://[^"]+)',body))
                image=next((i for i in images if 'tracking' not in i and 'pixel.' not in i and 'gravatar' not in i),'')
                if source=='Outer Space' and not image:
                    image=prior.get(link,{}).get('image','')
                    if not image and len(rows)<5:
                        try:image=article_meta(link).get('og:image','')
                        except Exception:pass
                tags=' '.join(clean(i.text) for i in item.findall('category'))[:240]
                rows.append(dict(title=title,url=link,image=html.unescape(image),date=date,tags=tags))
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
    prior.update({a['url']:a for a in fresh})
    items=[]
    for source in feeds:
        group=sorted((a for a in prior.values() if a['source']==source),key=lambda x:x['date'],reverse=True)
        items.extend(group[:22])
    items.sort(key=lambda x:x['date'],reverse=True)
    if items!=old.get('items'):
        base.write_text(json.dumps(dict(updated=now.isoformat(),items=items),ensure_ascii=False,indent=1)+'\n')
