"""Collect discounted products from the public Brazilian PS Store grid."""
import asyncio
import datetime as dt
import json
import math
import re
import shutil
from pathlib import Path

from lojas import deal

BASE = 'https://store.playstation.com'
URL = BASE + '/pt-br/category/3f772501-f6f8-49b7-abac-874a88ca4897/'
OUTPUT = Path('data/psn.json')


def cents(value):
    if not re.fullmatch(r'R\$\s*[\d.]+,\d\d', value or ''):
        return None
    return int(re.sub(r'\D', '', value))


def product(card):
    data = json.loads(card['meta'])
    price = data.get('price') or {}
    full = cents(price.get('base'))
    sale = 0 if price.get('isFree') else cents(price.get('discount'))
    path = card['path']
    if not full or sale is None or sale >= full or not re.fullmatch(r'/pt-br/(?:product|concept)/[\w-]+', path):
        return None
    image = card['image'].split('?')[0]
    image = image+'?w=440' if image.startswith('https://image.api.playstation.com/') else ''
    row = deal('PS Store:'+data['id'], data['name'], 'PlayStation', BASE+path, image,
               sale, full, member=price.get('isTiedToSubscription') or price.get('isExclusive'))
    row.update(shop='PS Store',department='Games')
    return row


async def grid(page, number):
    for attempt in range(3):
        try:
            response = await page.goto(URL+str(number), wait_until='domcontentloaded', timeout=25000)
            if response.status != 200:
                raise ValueError(response.status)
            meta = page.locator('[data-qa="ems-sdk-active-filters-metadata"]')
            cards = page.locator('a[data-telemetry-meta][href^="/pt-br/"]')
            await cards.first.wait_for(timeout=15000)
            text = await meta.text_content(timeout=4000)
            total = int(re.search(r'de ([\d.]+) resultados?', text)[1].replace('.', ''))
            rows = await cards.evaluate_all("""nodes => nodes.map(a=>({
                path:a.getAttribute('href'),meta:a.getAttribute('data-telemetry-meta'),
                image:a.closest('li')?.querySelector('img[src*="image.api.playstation.com"]')?.src||''
            }))""")
            if not rows or not total:
                raise ValueError('grade vazia')
            return total, rows
        except Exception as exc:
            if attempt == 2:
                raise RuntimeError(f'PS Store, página {number}: {exc}') from exc
            await asyncio.sleep(2+attempt*3)


async def collect():
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        chrome = shutil.which('google-chrome') or shutil.which('chromium') or '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
        browser = await pw.chromium.launch(executable_path=chrome, args=['--blink-settings=imagesEnabled=false'])
        try:
            context = await browser.new_context(locale='pt-BR')
            pages = [await context.new_page() for _ in range(2)]
            total, first = await grid(pages[0], 1)
            size = len(first)
            count = math.ceil(total/size)
            print('PSN', total, 'itens,', size, 'por página,', count, 'páginas', flush=True)
            if size != min(24,total) or count > 500:
                raise ValueError('paginação inesperada')
            collected = {1:first}
            pending = iter(range(2,count+1))

            async def worker(page):
                for n in pending:
                    await asyncio.sleep(.45)
                    actual, rows = await grid(page,n)
                    if actual != total or len(rows) != min(size,total-(n-1)*size):
                        raise ValueError(f'Grade alterada na página {n}: {actual}, {len(rows)}')
                    collected[n] = rows
                    if n%20 == 0:
                        print('PSN',n,'/',count,flush=True)

            await asyncio.gather(*(worker(p) for p in pages))
            products = {}
            for n in sorted(collected):
                for card in collected[n]:
                    row = product(card)
                    if row:
                        products[row['id']] = row
            if len(products) < total*.8:
                raise ValueError('Preços incompletos ou páginas duplicadas')
            # Reutiliza a sessão já aberta, sem comprometer os descontos.
            try:
                from agenda_links import ps_batch
                await asyncio.wait_for(ps_batch(pages[0]),timeout=65)
            except Exception as exc:
                print("Agenda PS Store mantida:",type(exc).__name__)
            return list(products.values()), total
        finally:
            await browser.close()


def snapshot(games,total,previous,now):
    today = now.date().isoformat()
    log = previous.get('history',{})
    history = {}
    for g in games:
        past = log.get(g['id'],[])[:]
        if not past or past[-1][1] != g['price']:
            past.append([today,g['price']])
        history[g['id']] = past[-90:]
    return dict(games=games,history=history,checked=today,items=total)


if __name__ == '__main__':
    games,total = asyncio.run(collect())
    old = json.loads((OUTPUT if OUTPUT.exists() else Path('data/store.json')).read_text())
    data = snapshot(games,total,old,dt.datetime.now(dt.timezone.utc))
    print(len(games),'descontos em reais')
    temp = OUTPUT.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    temp.replace(OUTPUT)

    from saude import record
    record('psn',len(games))
