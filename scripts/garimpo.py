"""Edição do Garimpo. Publica insumos editoriais das lojas, nunca rascunhos ou credenciais."""
import csv, datetime as dt, html, io, json, re, sys, unicodedata, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
from portal import get

ROOT=Path('data')
SCORES=ROOT/'notas.json'
FEED=ROOT/'garimpo.json'
def key(title):
    return re.sub('[^a-z0-9]','',unicodedata.normalize('NFD',title.casefold().replace('&','and')))

# Mesmo arquivo CC0 de games.csv usado em catalog.py. A nota do público é geral.
def index(path):
    platforms={'PlayStation 5':'PS5','PlayStation 4':'PS4','PC':'PC','Nintendo Switch':'Switch',
               'Nintendo Switch 2':'Switch 2','Xbox Series X':'Series','Xbox One':'XOne'}
    out={}
    with zipfile.ZipFile(path) as z:
        for row in csv.DictReader(io.TextIOWrapper(z.open('games.csv'),encoding='utf-8-sig')):
            p=row['platforms'].split(',');m=row['platform_metascores'].split(',')
            if len(p)!=len(m) or not row['userscore'] or not row['userscore_count']:continue
            scores={platforms[n]:int(v) for n,v in zip(p,m) if n in platforms and v.isdigit() and 60<=int(v)<=100}
            if scores and 0<float(row['userscore'])<=100 and float(row['userscore_count'])>=5:
                k=key(row['title'])
                out[k]=None if k in out else [round(float(row['userscore'])/10,1),scores]
    SCORES.write_text(json.dumps({k:v for k,v in out.items() if v},separators=(',',':'))+'\n')

def line(text,title):
    s=html.unescape(re.sub('<[^>]*>',' ',text or ''))
    s=' '.join(s.split())
    if not re.search(r'\b(de|na|que|seu|uma|para|com|em|por|um|nos|mais|os|você|dos|no|das|da)\b',s,re.I):return ''
    if key(s)==key(title) or len(s)<38 or re.search(r'\b(compre|adquira|expansão requer|requer o jogo|inclui os seguintes)\b',s,re.I):return ''
    return next((part for part in re.split(r'(?<=[.!?])\s+',s) if 38<=len(part)<=146 and
                 part.endswith(('.','!','?')) and '…' not in part and '...' not in part), '')

def info(r):
    title=r['title']
    if r['shop']=='PS Store':
        if not re.fullmatch(r'https://store.playstation.com/pt-br/product/[\w-]+',r['url']):return
        s=get(r['url'])
        urls=list(dict.fromkeys(re.findall(r'<img[^>]*src="(https://image.api.playstation.com/vulcan/[^"? ]+\.(?:jpg|jpeg|png))',s,re.I)))
        desc=re.search(r'<meta name="description" content="([^"]+)"',s)
        summary=line(desc[1],title) if desc else ''
        if not summary:
            for m in re.finditer(r'"type":"(?:SHORT|LONG)","(?:subType":[^,]+,")?value":',s):
                summary=line(json.JSONDecoder().raw_decode(s,m.end())[0],title)
                if summary:break
        if len(urls)>1 and summary:return urls[min(2,len(urls)-1)]+'?w=1080',summary,r['url']
    else:
        if r['shop']=='Steam' and r['id'].isdigit():appid=r['id']
        else:
            raw=json.loads(get('https://store.steampowered.com/api/storesearch/?cc=br&l=brazilian&term='+quote(title)))
            ids=[str(g['id']) for g in raw['items'] if key(g['name'])==key(title)]
            if len(ids)!=1:return
            appid=ids[0]
        if not appid.isdigit():return
        game=json.loads(get('https://store.steampowered.com/api/appdetails?cc=br&l=brazilian&appids='+appid))[appid]['data']
        if key(game['name'])!=key(title) or game['type']!='game':return
        summary=line(game.get('short_description'),title)
        images=game.get('screenshots') or []
        if images and summary:return images[0]['path_full'],summary,'https://store.steampowered.com/app/'+appid+'/'

def build():
    now=dt.datetime.now(dt.timezone.utc)
    today=now.date().isoformat()
    scores=json.loads(SCORES.read_text())
    existing=json.loads(FEED.read_text())['entries'] if FEED.exists() else []
    cache={i['id']:i for i in existing}
    entries=[]
    def enrich(pair):
        r,meta=pair
        try:
            if r['id'] in cache and line(cache[r['id']].get('line'),r['title']):return {**cache[r['id']],**meta}
            data=info(r)
            if data:
                scene,summary,url=data
                if not re.match(r'^https://(?:image\.api\.playstation\.com/vulcan/|(?:[\w-]+\.)*(?:steamstatic\.com|akamaihd\.net)/)',scene):return
                return dict(id=r['id'],scene=scene,line=summary,source=url,**meta)
        except (ValueError,KeyError,TypeError,IndexError,OSError,RuntimeError):return
        except Exception as err:print(type(err).__name__,r['id'],flush=True)
    stores={k:[] for k in ('PS Store','Steam','Xbox','Nintendo','Humble')}
    for name in ('psn','xbox','store'):
        data=json.loads((ROOT/(name+'.json')).read_text())
        for r in data['games']:
            shop=r['shop']
            if name=='store' and shop in ('PS Store','Xbox'):continue
            title=r['title']
            if r.get('member') or not r.get('price') or r['discount']<30 or len(title)>56:continue
            if r.get('until') and r['until']<now.isoformat():continue
            if re.search(r'\b(DLC|pack|demo|pass|bundle|upgrade|remaster collection|soundtrack)\b',title,re.I):continue
            result=scores.get(key(title))
            if not result:continue
            user,values=result
            plat={'Steam':'PC','Humble':'PC','Xbox':'Series' if 'Series' in values else 'XOne',
                  'PS Store':'PS5' if '-PPSA' in r['id'] else 'PS4' if '-CUSA' in r['id'] else ''}.get(shop,r['platform'])
            critic=values.get(plat)
            if not critic or critic<73 or user<6:continue
            history=data['history'].get(r['id'],[])
            low=len(history)>1 and min(v for _,v in history)>=r['price']
            rank=r['discount']*.38+critic*.38+user*2.4+(9 if low else 0)+(5 if r['price']<4000 else 0)
            platform={'Series':'Xbox Series','XOne':'Xbox One'}.get(plat,plat)
            stores[shop].append((rank,r,dict(platform=platform,score=critic,audience=user)))
    def store(pair):
        shop,rows=pair
        selected=[];seen=set()
        for _,r,meta in sorted(rows,key=lambda x:x[0],reverse=True):
            if key(r['title']) in seen:continue
            seen.add(key(r['title']))
            item=enrich((r,meta))
            if item:selected.append(item)
            if len(selected)>=10 or len(seen)>=24:break
        print(shop,len(rows),'candidatos',len(selected),'completos',flush=True)
        return selected
    with ThreadPoolExecutor(max_workers=3) as pool:
        for batch in pool.map(store,stores.items()):entries.extend(batch)
    if len(entries)<5:raise ValueError('Amostra insuficiente')
    FEED.write_text(json.dumps(dict(checked=today,entries=entries),ensure_ascii=False,separators=(',',':'))+'\n')

    from saude import record
    record('garimpo',len(entries))

if __name__=='__main__':
    if len(sys.argv)>1:index(sys.argv[1])
    else:build()
