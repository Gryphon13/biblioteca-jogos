"""Percorre as ofertas brasileiras disponíveis sem login pelo botão Carregar mais."""
import datetime as dt
import json
import re
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, TimeoutError as BrowserTimeout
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

def collect():
    chrome=shutil.which('google-chrome') or shutil.which('chromium') or '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    games={}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=chrome)
        page=browser.new_page(locale='pt-BR')
        page.route('**/*',lambda r:r.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg"/>') if r.request.resource_type=='image' else r.continue_())
        page.goto(URL,wait_until='domcontentloaded',timeout=60000)
        cards=page.locator(CARDS)
        cards.first.wait_for()
        page.wait_for_timeout(2200)
        reject=page.get_by_role('button',name='Rejeitar',exact=True)
        if reject.is_visible():reject.click()
        more=page.get_by_role('button',name='Carregar mais')
        seen=0
        for i in range(155):
            batch=cards.evaluate_all("""(a,start)=>a.slice(start).map(e=>({url:e.href,title:e.title,label:e.innerText,image:e.querySelector('img')?.src||''}))""",seen)
            if not seen and not batch:raise ValueError('Sem cartões')
            seen+=len(batch)
            for card in batch:
                row=product(card)
                if row:games[row['id']]=row
            if i%10==0:print(seen,len(games),flush=True)
            if not more.is_visible():break
            try:
                page.wait_for_timeout(475)
                more.click(timeout=7000)
                cards.nth(seen).wait_for(state='attached',timeout=11500)
            except BrowserTimeout:break
        browser.close()
    return list(games.values()),seen

if __name__=='__main__':
    rows,total=collect()
    old=json.loads((OUTPUT if OUTPUT.exists() else Path('data/store.json')).read_text())
    if len(rows)<max(45,old.get('items',0)*0.65):raise ValueError('Leitura incompleta da loja Xbox')
    if sum(bool(r['image']) for r in rows)<len(rows)//2:raise ValueError('Imagens indisponíveis')
    data=snapshot(rows,total,old,dt.datetime.now(dt.timezone.utc))
    print(len(rows),'descontos Xbox em reais')
    OUTPUT.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')

    from saude import record
    record('xbox',len(rows))
