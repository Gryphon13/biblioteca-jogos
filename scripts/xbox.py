"""Percorre as ofertas brasileiras disponíveis sem login pelo botão Carregar mais."""
import datetime as dt
import json
import re
import shutil
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from lojas import deal
from psn import snapshot

URL='https://www.xbox.com/pt-BR/games/browse/game-deals'
OUTPUT=Path('data/xbox.json')
CARDS='a[title][href*="/games/store/"]'

def product(card):
    url=card['url']
    if not re.fullmatch(r'https://www.xbox.com/pt-br/games/store/[^/?]+/[a-z0-9]{12}',url,re.I):return
    values=[int(re.sub(r'\D','',v)) for v in re.findall(r'R\$\s*[\d.]+,\d\d',card['label'])]
    if len(values)!=2 or not 0<values[1]<values[0]:return
    key=url.split('/')[-1].upper()
    image=card['image'].split('?')[0]
    if not image.startswith('https://store-images.s-microsoft.com/'):image=''
    row=deal('Xbox:'+key,card['title'],'Xbox',url,image,values[1],values[0],
             member=bool(re.search('game pass|assinante|membro',card['label'][len(card['title']):],re.I)))
    return dict(row,shop='Xbox',department='Games')

def announced_total(text):
    match=re.search(r'Ofertas de jogos\s*\(([\d.]+)\s+jogos?\)|jogos mostrados de\s+([\d.]+)\s+jogos?',text,re.I)
    if match:return int((match[1] or match[2]).replace('.',''))
    return None

def read_order(browser,order,deadline=float('inf')):
    from playwright.sync_api import TimeoutError as BrowserTimeout
    page=browser.new_page(locale='pt-BR')
    try:
        page.route('**/*',lambda r:r.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg"/>') if r.request.resource_type=='image' else r.continue_())
        page.goto(URL,wait_until='domcontentloaded',timeout=60000)
        cards=page.locator(CARDS)
        cards.first.wait_for()
        page.wait_for_timeout(2200)
        reject=page.get_by_role('button',name='Rejeitar',exact=True)
        if reject.is_visible():reject.click()
        if order:
            page.get_by_role('button',name='Classificar por').click(timeout=6500)
            page.get_by_text(order,exact=True).first.click(timeout=6500)
            page.wait_for_timeout(1800)
            cards.first.wait_for()
        more=page.get_by_role('button',name='Carregar mais')
        expected=announced_total(page.locator('body').inner_text()[:2400])
        print('Ordem:',order or 'Relevância','Total anunciado:',expected,flush=True)
        seen=0
        for i in range(350):
            size=cards.count()
            if not size:raise ValueError('Sem cartões')
            seen=size
            if i%20==0:print(order,seen,flush=True)
            if (expected and seen>=expected) or time.monotonic()>=deadline:break
            for delay in (325,1800,3500):
                page.wait_for_timeout(delay)
                if cards.count()>seen:break
                if not more.is_visible():continue
                try:
                    more.click(timeout=4000)
                    cards.nth(seen).wait_for(state='attached',timeout=10000)
                    break
                except BrowserTimeout:
                    if cards.count()>seen:break
            else:break
        batch=cards.evaluate_all("""a=>a.map(e=>({url:e.href,title:e.title,label:e.innerText,image:e.querySelector('img')?.src||''}))""")
        print(order,len(batch),'cartões',flush=True)
        return batch,expected
    finally:
        page.close()

def combine(batches):
    unique={}
    for batch in batches:
        for card in batch:
            key=card['url'].split('?')[0].rstrip('/').split('/')[-1].upper()
            if re.fullmatch('[A-Z0-9]{12}',key):
                unique[key]=card
    return unique

def read_batch(order,deadline):
    from playwright.sync_api import sync_playwright, Error as BrowserError
    chrome=shutil.which('google-chrome') or shutil.which('chromium') or '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=chrome)
        try:
            return read_order(browser,order,deadline)
        except (BrowserError,ValueError) as error:
            print(order,str(error)[:160],flush=True)
            return [],0
        finally:
            browser.close()

def verified(batches,expected):
    merged=combine(batches)
    if not expected:raise ValueError('A loja não mostrou a quantidade de produtos')
    # O total indicado pode exceder a soma dos cartões que a vitrine entrega.
    # Manter a edição anterior se mais de 5% ficarem sem confirmação.
    if len(merged)<expected*0.95:raise ValueError(f'Leitura incompleta: {len(merged)} de {expected}')
    rows=[row for card in merged.values() if (row:=product(card))]
    if len(rows)<max(45,expected*0.95):raise ValueError('Poucos descontos válidos da loja Xbox')
    if sum(bool(r['image']) for r in rows)<len(rows)//2:raise ValueError('Imagens indisponíveis')
    return rows,len(merged),expected

def collect():
    # A vitrine pode ocultar o botão antes do total anunciado. Cruzar por ID
    # evita repetir produtos e permite recuperar os blocos ausentes em outra ordem.
    batches=[]
    expected=0
    end=time.monotonic()+550
    with ThreadPoolExecutor(max_workers=2) as pool:
        for pair in [('Título: A - Z','Título: Z - A'),('Preço: baixo-alto','Preço: alto-baixo')]:
            deadline=min(end,time.monotonic()+270)
            tasks=[pool.submit(read_batch,order,deadline) for order in pair]
            for task in tasks:
                batch,count=task.result()
                expected=max(expected,count or 0)
                batches.append(batch)
            n=len(combine(batches))
            print('IDs únicos:',n,'de',expected,flush=True)
            if expected and n>=expected:break
    return verified(batches,expected)

def publish(rows,total,expected):
    old=json.loads((OUTPUT if OUTPUT.exists() else Path('data/store.json')).read_text())
    data=snapshot(rows,total,old,dt.datetime.now(dt.timezone.utc))
    data['advertised']=expected
    print(len(rows),'descontos Xbox em reais')
    temp=OUTPUT.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    temp.replace(OUTPUT)
    from saude import record
    record('xbox',len(rows),coverage=dict(found=total,advertised=expected))

if __name__=='__main__':
    publish(*collect())
