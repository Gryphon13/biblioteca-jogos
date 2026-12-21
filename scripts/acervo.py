"""Acervo público na coleta de ofertas existente. Nunca lê metas nem notas privadas."""
import datetime as dt
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
from agenda_links import slug, fetch

STEAM = 'https://store.steampowered.com/'
DISCOS = 'https://vinilrecords.com.br/produto/'
VINIL = ['the-beatles-abbey-road-capa-digitalizada-o','elis-tom-elis-regina-e-tom-jobim',
         'supertramp-breakfast-in-america-picture-disc-importado','pink-floyd-the-dark-side-of-the-moon']

def get_title(title, old, today):
    result = {'checked':today}
    app = old.get('app')
    if not app:
        data = json.loads(fetch(STEAM+'api/storesearch/?cc=br&l=brazilian&term='+quote(title)))
        ids = {x['id'] for x in data['items'] if x['type']=='app' and slug(title)==slug(x['name'])}
        if len(ids)!=1:
            return result
        app = ids.pop()

    def detail(n):
        data = json.loads(fetch(STEAM+'api/appdetails?appids='+str(n)+'&l=brazilian&cc=br'))
        return data[str(n)].get('data',{})

    item = detail(app)
    if item.get('type')!='game' or slug(item['name'])!=slug(title):
        return result
    result.update(app=app, url=STEAM+'app/'+str(app)+'/', title=title)
    site = item.get('website') or ''
    if re.fullmatch(r'https://[^\s]+',site):
        result['site'] = site
    if item.get('movies'):
        result['trailer'] = True
    def price(row):
        p = row.get('price_overview',{})
        if p.get('currency')!='BRL' or p.get('final',0)<=0:
            return
        ident = str(row['steam_appid'])
        return dict(title=row['name'], id=ident, url=STEAM+'app/'+ident+'/', shop='Steam',
                    currency='BRL',price=p['final'],original=p['initial'] if p['discount_percent'] else None,
                    discount=p['discount_percent'],platform='PC',department='Games',
                    image=row.get('header_image',''),seen=today)
    result['price'] = price(item)
    if item.get('dlc'):
        result['dlc'] = STEAM+'dlc/'+str(app)+'/'
        try:
            extra = detail(item['dlc'][0])
            if extra.get('type')=='dlc' and str(extra.get('fullgame',{}).get('appid'))==str(app):
                result['extra'] = price(extra)
        except Exception:
            pass
    return result

def disc(slug):
    url = DISCOS+slug+'/'
    for script in re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>',fetch(url),re.S):
        try:
            data = json.loads(script)
        except ValueError:
            continue
        for product in data.get('@graph',[data]) if isinstance(data,dict) else data:
            if product.get('@type')=='Product':
                return url, dict(name=product.get('name'),offers=product.get('offers'),**{'@type':'Product'})
    raise ValueError('Sem ficha de disco')

def update(data, today):
    titles = {g['title'] for g in json.loads(Path('data/games.json').read_text()) if not g.get('deletedAt')}
    # Inclui novas fichas publicadas, sem baixar campos da área privada.
    try:
        import subprocess
        key = re.search(r'publishableKey:\s*"([^"]+)"',Path('boot.js').read_text())[1]
        url = 'https://yasqxdskeawmpexwwmjj.supabase.co/rest/v1/game_cards?select=title:data-%3E%3Etitle'
        public = json.loads(subprocess.check_output(['curl','-fsS','--max-time','8','-H','apikey: '+key,url]))
        titles.update(r['title'] for r in public if r.get('title'))
    except Exception:
        print('Biblioteca inicial usada nesta rodada')
    records = data.setdefault('library',{})
    pending = sorted(titles,key=lambda t:(records.get(t,{}).get('checked',''),t))[:18]
    def read(t):
        try:
            return get_title(t,records.get(t,{}),today)
        except Exception:
            return None
    with ThreadPoolExecutor(max_workers=3) as pool:
        for t,r in zip(pending,pool.map(read,pending)):
            if r:
                records[t] = r
            elif t not in records:
                records[t] = {'checked':today}
    ids = {x['id'] for x in data['games'] if x['shop']=='Steam'}
    for entry in records.values():
        offer = entry.get('price')
        if not offer or offer['id'] in ids or (dt.date.fromisoformat(today)-dt.date.fromisoformat(offer['seen'])).days>=3:
            continue
        ids.add(offer['id'])
        log = data['history'].setdefault(offer['id'],[])
        if not log or log[-1][1]!=offer['price']:
            log.append([offer['seen'],offer['price']])
        data['history'][offer['id']] = log[-90:]
        data['games'].append(offer)
    if data.get('vinylDate')!=today:
        vinyl = {}
        for name in VINIL:
            try:
                url,product = disc(name)
                vinyl[url] = product
            except Exception:
                continue
        if vinyl:
            data.update(vinylDate=today,vinyl=vinyl)
