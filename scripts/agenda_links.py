"""Resolve fichas brasileiras por título e plataforma, em lotes limitados."""
import concurrent.futures
import datetime as dt
import html
import json
import re
import subprocess
import unicodedata
from urllib.parse import quote

def clean(title):
    return re.sub(r'\s*\((?:JP|NA|EU|WW|AU|PAL|JP/AS)\)$','',title,flags=re.I).strip()

def slug(title):
    title=unicodedata.normalize('NFD',clean(title).lower().replace('™','').replace('®','').replace('&',' and '))
    return re.sub('[^a-z0-9]+','-',re.sub(r"[\u0300-\u036f'’]",'',title)).strip('-')

def fetch(url):
    return subprocess.check_output(['curl','-fsSL','--max-time','8','--max-filesize','3500000',
        '--proto','=https',url],stderr=subprocess.DEVNULL).decode(errors='replace')

def xbox_link(page,title,device):
    _,marker,tail=page.partition('"productSummaries":')
    if not marker:return
    data=json.JSONDecoder().raw_decode(tail.lstrip())[0]
    ids={p['productId'] for p in data.values() if p.get('productKind')=='Game'
         and device in p.get('availableOn',[]) and slug(p.get('title',''))==slug(title)
         and re.fullmatch('[A-Z0-9]{12}',p.get('productId',''))}
    if len(ids)==1:
        return 'https://www.xbox.com/pt-BR/games/store/'+slug(title)+'/'+ids.pop()

def nintendo_link(title,platform):
    suffix='switch-2' if platform=='Switch 2' else 'switch'
    url='https://www.nintendo.com/pt-br/store/products/'+slug(title)+'-'+suffix+'/'
    match=re.search(r'<title\b[^>]*>(.*?) para Nintendo '+platform+r' - Site Oficial',fetch(url),re.I)
    if match and slug(html.unescape(match[1]))==slug(title):return url

def resolve(game):
    title=clean(game['title'])
    if not slug(title) or not re.search('[a-zA-Z]',title):return {}
    systems={x.strip() for x in game['platform'].split(',')}
    links={}
    if systems & {'Xbox Series','XBO'}:
        try:
            page=fetch('https://www.xbox.com/pt-BR/Search/Results?q='+quote(title,safe=''))
            for name,device in [('Xbox Series','XboxSeriesX'),('XBO','XboxOne')]:
                if name in systems and (url:=xbox_link(page,title,device)):links[name]=url
        except (subprocess.SubprocessError,ValueError,AttributeError,TypeError):pass
    for platform in systems & {'Switch','Switch 2'}:
        try:
            if url:=nintendo_link(title,platform):links[platform]=url
        except subprocess.SubprocessError:pass
    return links

def enrich_links(games,previous,today):
    cache={(x['title'],x['platform']):x for x in previous if x.get('linksChecked')}
    # As fichas de PS são atualizadas na execução da coleta da PS Store.
    ps={(x['title'],x['platform']):x for x in previous if x.get('psChecked')}
    pending=[]
    for item in games:
        old=cache.get((item['title'],item['platform']),{})
        for k in ('stores','linksChecked'):
            if old.get(k):item[k]=old[k]
        prior=ps.get((item['title'],item['platform']))
        if prior:
            item['psChecked']=prior['psChecked']
            for k in ('PS4','PS5'):
                if k in prior.get('stores',{}):item.setdefault('stores',{})[k]=prior['stores'][k]
        if re.search(r'Switch|Xbox|XBO',item['platform']) and item.get('linksChecked','')<(today-dt.timedelta(days=6)).isoformat():
            pending.append(item)
    batch=sorted(pending,key=lambda x:(x.get('linksChecked',''),x['date']<today.isoformat(),x['date']))[:10]
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        for item,result in zip(batch,pool.map(resolve,batch)):
            if result:item['stores']={**item.get('stores',{}),**result}
            item['linksChecked']=today.isoformat()

def set_local_date(game,release):
    if not release.get('steam_release_date') or release.get('coming_soon_display') not in ('date_full',None,''):return
    from zoneinfo import ZoneInfo
    date=dt.datetime.fromtimestamp(release['steam_release_date'],ZoneInfo('America/Sao_Paulo')).date()
    # Uma conversão de fuso deve mudar no máximo um dia. Não trocar a data
    # de um port pela data original, nem mexer na data de outros consoles.
    if abs((date-dt.date.fromisoformat(game['date'])).days)>1:return
    game.update(steamBR=date.isoformat(),earlyAccess=bool(release.get('is_early_access')))
    if {v.strip() for v in game['platform'].split(',')} <= {'PC','OSX','LIN'}:
        game['date']=game['steamBR']

def steam_dates(games):
    from urllib.parse import urlencode
    by_id={}
    for game in games:
        if 'PC' not in game['platform']:continue
        match=re.fullmatch(r'https://store\.steampowered\.com/app/(\d+)/?',game.get('imagePage',''))
        if match:by_id.setdefault(int(match[1]),[]).append(game)
    for start in range(0,len(by_id),40):
        ids=list(by_id)[start:start+40]
        request=dict(ids=[dict(appid=i) for i in ids],context=dict(language='brazilian',country_code='BR'),
                     data_request=dict(include_release=True))
        try:
            data=json.loads(fetch('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?'+urlencode({'input_json':json.dumps(request,separators=(',',':'))})))
            for item in data['response']['store_items']:
                for game in by_id.get(item.get('appid'),[]):
                    set_local_date(game,item.get('release',{}))
        except (subprocess.SubprocessError,KeyError,TypeError,ValueError):continue

def playstation_link(cards,title,platform):
    matches=set()
    for card in cards:
        meta=json.loads(card['meta'] or '{}')
        path=card['path']
        if (slug(title) and slug(meta.get('name',''))==slug(title)
            and platform in re.findall(r'\bPS[45]\b',card['label'])
            and re.fullmatch('/pt-br/(?:concept|product)/[A-Za-z0-9_-]+',path)):
            matches.add('https://store.playstation.com'+path)
    if len(matches)==1:return matches.pop()

async def ps_batch(page):
    from pathlib import Path
    path=Path('data/releases.json')
    games=json.loads(path.read_text())
    today=dt.date.today()
    pending=[g for g in games if 'PS' in g['platform'] and
             g.get('psChecked','')<(today-dt.timedelta(days=6)).isoformat()]
    for game in sorted(pending,key=lambda g:(g.get('psChecked',''),g['date']<today.isoformat(),g['date']))[:9]:
        try:
            await page.goto('https://store.playstation.com/pt-br/search/'+quote(clean(game['title']),safe=''),
                            wait_until='domcontentloaded',timeout=8000)
            cards=page.locator('a[data-telemetry-meta][href^="/pt-br/"]')
            await cards.first.wait_for(timeout=5000)
            rows=await cards.evaluate_all("""nodes => nodes.map(a=>({
                path:a.getAttribute('href'),meta:a.getAttribute('data-telemetry-meta'),
                label:a.closest('li')?.innerText||a.innerText
            }))""")
            for platform in ('PS4','PS5'):
                if platform in game['platform'] and (url:=playstation_link(rows,game['title'],platform)):
                    game.setdefault('stores',{})[platform]=url
        except Exception as exc:
            print('Busca PS Store sem resultado confirmado:',game['title'],type(exc).__name__)
        game['psChecked']=today.isoformat()
    if pending:
        temp=path.with_suffix('.tmp')
        temp.write_text(json.dumps(games,ensure_ascii=False,indent=1)+'\n')
        temp.replace(path)
