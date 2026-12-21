"""Ofertas das vitrines públicas. Valores em centavos da moeda da loja."""
import datetime as dt
import html
import json
import re
import shutil
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from portal import get
UTC = dt.timezone.utc
def objects(data):
    if isinstance(data, dict):
        yield data
        for child in data.values():
            yield from objects(child)
    elif isinstance(data, list):
        for child in data:
            yield from objects(child)

def deal(key, title, platform, url, image, price, base, currency='BRL', member=False, until=''):
    return dict(id=str(key), title=title, platform=platform, url=url, image=image or '',
                price=price, original=base, currency=currency, member=bool(member), until=until,
                discount=min(100 if not price else 99,round(100*(base-price)/base)) if base else 0)

def campaigns(home, host, pattern, parse):
    raw=get(home)
    paths=list(dict.fromkeys(re.findall(pattern,raw)))[:18]
    yield from parse(raw)
    def load(path):
        try:return list(parse(get(host+path)))
        except Exception as error:
            print('Campanha indisponível',path,str(error)[:80],flush=True)
            return []
    with ThreadPoolExecutor(max_workers=2) as pool:
        for batch in pool.map(load,paths):
            yield from batch

def steam_sales():
    # A busca brasileira inclui dezenas de milhares de resultados. Limitar a leitura.
    for start in range(0,1000,100):
        if start:time.sleep(1)
        data=json.loads(get(f'https://store.steampowered.com/search/results/?query&start={start}&count=100&specials=1&cc=br&l=brazilian&infinite=1&category1=998'))
        for key,body in re.findall(r'<a\s+href="https://store.steampowered.com/app/(\d+)/[^"]+"(.*?)</a>',data['results_html'],re.S):
            title=re.search(r'<span class="title">([^<]+)</span>',body)
            image=re.search(r'<img src="(https://[^"]+)"',body)
            amounts=re.findall(r'class="discount_(?:original|final)_price">R\$\s*([\d.]+,\d\d)<',body)
            if not title or len(amounts)!=2:continue
            base,price=[int(re.sub(r'\D','',a)) for a in amounts]
            if not 0<price<base:continue
            yield deal(key,html.unescape(title[1]),'PC','https://store.steampowered.com/app/'+key+'/',
                       image[1] if image else '',price,base)
        if start+100>=data['total_count']:break

def steam_catalog(featured):
    items={}
    try:items={r['id']:r for r in featured()}
    except Exception as error:print('Destaques Steam',str(error)[:90])
    try:
        for row in steam_sales():
            items.setdefault(row['id'],{}).update(row)
    except Exception as error:print('Busca Steam',str(error)[:90])
    return items.values()

def xbox():
    host='https://www.xbox.com'
    yield from campaigns(host+'/pt-BR/promotions/sales/sales-and-specials',host+'/pt-BR',
                         r'href="https://www.xbox.com(/games/browse/[\w.-]+)"',xbox_page)

def xbox_page(raw):
    data=json.JSONDecoder().raw_decode(raw.split('window.__PRELOADED_STATE__ = ')[1])[0]
    urls={link.split('?')[0].split('/')[-1].upper():link.split('?')[0] for link in
          re.findall(r'href="(https://www.xbox.com/pt-[Bb][Rr]/games/store/[^"]+)"',raw)}
    for item in objects(data.get('content') or data.get('core2') or {}):
        if not item.get('productId') or item.get('productKind')!='Game':continue
        key=item['productId']
        for variant in sorted(item.get('specificPrices',{}).get('purchaseable',[]),key=lambda v:v.get('eligibilityInfo',{}).get('eligibility')!='None'):
            if variant.get('currency')!='BRL' or not variant.get('discountPercentage'):continue
            end=variant.get('endDateUtc','')
            if end:end=dt.datetime.strptime(end,'%m/%d/%Y %H:%M:%S').replace(tzinfo=UTC).isoformat()
            image=item.get('images',{}).get('boxArt',{}).get('url','')
            link=urls.get(key,'https://www.xbox.com/pt-BR/games/store/-/'+key)
            yield deal(key,item['title'],'Xbox',link,image,round(variant['listPrice']*100),
                       round(variant['msrp']*100),member=variant.get('eligibilityInfo',{}).get('eligibility')!='None',until=end)
            break

def nintendo():
    host='https://www.nintendo.com'
    yield from campaigns(host+'/pt-br/store/sales-and-deals/',host,
                         r'href="(/pt-br/store/sales-and-deals/[\w-]+/)"',nintendo_page)

def nintendo_page(raw):
    data=json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',raw,re.S)[1])
    for item in objects(data):
        prices=item.get('prices') or {}
        if not item.get('urlKey') or not prices.get('discounted') or prices.get('currency')!='BRL':continue
        if (item.get('topLevelCategory') or {}).get('code') not in ('GAMES','DLC'):continue
        art=(item.get('productImage') or {}).get('publicId')
        yield deal(item['sku'],item['name'],(item['platform'] if isinstance(item['platform'],str) else item['platform']['label']).replace('Nintendo ',''),
                   'https://www.nintendo.com/pt-br/store/products/'+item['urlKey']+'/',
                   'https://assets.nintendo.com/image/upload/c_limit,w_480/f_auto/q_auto/'+art if art else '',
                   round(prices['finalPrice']*100),round(prices['regularPrice']*100),member=item.get('requiresSubscription'))

def humble():
    host='https://www.humblebundle.com'
    yield from campaigns(host+'/store',host,r'href="(/store/promo/[\w-]+)"',humble_page)

def humble_page(raw):
    raw=raw.replace('\\"','"')
    for m in re.finditer(r'\{"id":"[\w-]+","productKey":',raw):
        try:item=json.JSONDecoder().raw_decode(raw,m.start())[0]
        except ValueError:continue
        p=item.get('displayPrice') or {}
        if not p.get('isSale') or not item.get('url','').startswith('/store/'):continue
        if p['currentPrice']['currencyCode']!='USD' or p['basePrice']['currencyCode']!='USD':continue
        yield deal(item['productKey'],item['title'],'PC','https://www.humblebundle.com'+item['url'],item['thumbnail'],
                   p['currentPrice']['centAmount'],p['basePrice']['centAmount'],'USD',until=p.get('validUntil') or '')

def playstation():
    # A loja monta os cartões no navegador. Usar um perfil temporário sem conta.
    chrome=shutil.which('google-chrome') or shutil.which('chromium') or '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    base='https://store.playstation.com'
    with tempfile.TemporaryDirectory() as folder:
        page=subprocess.check_output([chrome,'--headless','--disable-gpu','--no-first-run','--disable-background-networking',
            '--user-data-dir='+folder,'--virtual-time-budget=22000','--dump-dom',base+'/pt-br/pages/deals'],
            timeout=75,stderr=subprocess.DEVNULL).decode('utf8','replace')
    def money(text):
        return int(re.sub(r'\D','',text))
    for block in page.split('data-telemetry-meta="')[1:]:
        try:
            p=json.loads(html.unescape(block.split('"',1)[0]))
            price=p['price']
            if not price['base'].startswith('R$') or not (price.get('discount') or price.get('isFree')):continue
            path=re.search(r'href="(/pt-br/(?:product|concept)/[^"]+)"',block)
            if not path:continue
            img=re.search(r'src="(https://image.api.playstation.com/[^"?]+)',block)
            yield deal(p['id'],p['name'],'PlayStation',base+path[1],img[1]+'?w=440' if img else '',
                       0 if price.get('isFree') else money(price['discount']),money(price['base']),
                       member=price.get('isTiedToSubscription') or price.get('isExclusive'))
        except (KeyError,TypeError,ValueError,AttributeError):continue

def valid(item, now):
    if not item.get('until'):return True
    try:return dt.datetime.fromisoformat(item['until'].replace('Z','+00:00'))>now
    except (ValueError,TypeError):return False

def refresh(steam):
    file=Path('data/store.json')
    data=json.loads(file.read_text())
    if not data.get('checked') and Path('.git').exists():
        # The first scheduled migration may restore an older, Steam-only snapshot.
        baseline=subprocess.run(['git','show','HEAD:data/store.json'],capture_output=True)
        if baseline.returncode==0:
            bundled=json.loads(baseline.stdout)
            if bundled.get('checked'):
                bundled['history'].update(data.get('history',{}))
                data=bundled
    now=dt.datetime.now(UTC)
    today=now.date().isoformat()
    shops={'Steam':lambda:steam_catalog(steam),'PS Store':playstation,'Xbox':xbox,'Nintendo':nintendo,'Humble':humble}
    history=data.get('history',{})
    last=data.get('checked',{})
    games=[]
    report={}
    for shop,reader in shops.items():
        try:
            current={}
            for row in reader():
                if not valid(row,now):continue
                if shop!='Steam':
                    if row['price']<0 or row['discount']<=0:continue
                    row['id']=shop+':'+row['id']
                row.update(shop=shop,department='Games')
                row.setdefault('currency','BRL')
                if row.get('member') and row['id'] in current:continue
                current[row['id']]=row
            if not current:raise ValueError('vitrine vazia')
            rows=list(current.values())
            report[shop]=len(rows)
            last[shop]=today
            print(shop,len(rows),flush=True)
        except Exception as error:
            print(shop,'mantendo a última leitura válida',str(error)[:120],flush=True)
            rows=[r for r in data['games'] if r.get('shop','Steam')==shop and valid(r,now) and last.get(shop,today)>=(now-dt.timedelta(days=2)).date().isoformat()]
        for row in rows:
            if row.get('price') is None:continue
            log=history.setdefault(row['id'],[])
            if not log or log[-1][1]!=row['price']:log.append([today,row['price']])
            history[row['id']]=log[-90:]
        games.extend(rows)
    try:
        rate=json.loads(get('https://economia.awesomeapi.com.br/last/USD-BRL'))['USDBRL']
        data['usd']={'value':float(rate['bid']),'date':rate['create_date'][:10]}
    except Exception:print('Câmbio indisponível')
    data.update(catalog=2,games=games,history=history,checked=last,updated=max(last.values(),default=data['updated']))
    try:
        from acervo import update
        update(data,today)
    except Exception as error:
        print('Consulta complementar do acervo indisponível',type(error).__name__)
    file.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')

    from saude import record
    for shop in shops:
        record(shop,report.get(shop,0),ok=shop in report)
