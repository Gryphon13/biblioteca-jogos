"""Read release dates and attach art confirmed for the same game."""
import concurrent.futures
import datetime as dt
import html
import json
import os
import re
import subprocess
import unicodedata
from pathlib import Path
from urllib.parse import quote, unquote, urlencode, urlsplit
from portal import get,clean
from sinopses import describe, steam_info, context

today=dt.date.today()
destination=Path('data/releases.json')
old_games=json.loads(destination.read_text()) if destination.exists() else []
previous_size=len(old_games)
if os.getenv('GITHUB_ACTIONS'):
    bundled=json.loads(subprocess.check_output(['git','show','HEAD:data/releases.json']))
    previous_size=previous_size or len(bundled)
    old_games=bundled+old_games

def title_key(title):
    title=re.sub(r'\s+\((?:JP|NA|EU|WW|AU|PAL)\)$','',title,flags=re.I)
    title=re.sub(r'\s+\((?:\d{4} )?video game\)$','',title,flags=re.I)
    title=unicodedata.normalize('NFKD',title).casefold().replace('&','and').replace('×','x')
    return ''.join(char for char in title if char.isalnum())

def asset_url(value,domain):
    parsed=urlsplit(value or '')
    host=parsed.hostname or ''
    if parsed.scheme=='https' and (host==domain or host.endswith('.'+domain)):
        return parsed._replace(query='',fragment='').geturl()
    return ''

def get_json(base,params):
    result=subprocess.check_output([
        'curl','-fsSL','--proto','=https','--max-time','12','--max-filesize','500000',
        '--user-agent','Gryphon Games release agenda/1.0 (https://github.com/Gryphon13/biblioteca-jogos)',
        base+'?'+urlencode(params),
    ])
    return json.loads(result)

def steam_art(game):
    title=game['title']
    term=re.sub(r'\s+\((?:JP|NA|EU|WW|AU|PAL)\)$','',title,flags=re.I)
    try:
        results=get_json('https://store.steampowered.com/api/storesearch/',dict(term=term,l='english',cc='br'))
        item=next((x for x in results.get('items',[]) if x.get('type')=='app' and title_key(x['name'])==title_key(title)),None)
        if not item:return {}
        appid=int(item['id'])
        details=get_json('https://store.steampowered.com/api/appdetails',dict(appids=appid,l='brazilian',cc='br')).get(str(appid),{}).get('data',{})
        if details and title_key(details.get('name',''))!=title_key(title):return {}
        image=asset_url(details.get('header_image'),'steamstatic.com') or asset_url(item.get('tiny_image'),'steamstatic.com')
        hero=next((url for screenshot in details.get('screenshots',[]) if (url:=asset_url(screenshot.get('path_full'),'steamstatic.com'))),'')
        if not image:return {}
        return dict(**(steam_info(details) if details else {}),image=image,heroImage=hero,imageSource='Steam',imagePage=f'https://store.steampowered.com/app/{appid}/')
    except (ValueError,KeyError,subprocess.SubprocessError):
        return {}

def wiki_art(games):
    pages={}
    for game in games:
        parsed=urlsplit(game['url'])
        page=unquote(parsed.path.removeprefix('/wiki/')).replace('_',' ')
        if parsed.netloc=='en.wikipedia.org' and not parsed.fragment and title_key(page)==title_key(game['title']):
            pages[page]=game
    names=list(pages)
    for start in range(0,len(names),35):
        batch=names[start:start+35]
        try:
            payload=get_json('https://en.wikipedia.org/w/api.php',dict(
                action='query', format='json', formatversion=2, prop='pageimages',
                piprop='thumbnail', pilicense='any', pilimit=len(batch), pithumbsize=640,
                titles='|'.join(batch),
            ))
        except (ValueError,subprocess.SubprocessError):
            continue
        for page in payload.get('query',{}).get('pages',[]):
            game=pages.get(page['title'])
            thumb=page.get('thumbnail',{})
            image=asset_url(thumb.get('source'),'wikimedia.org')
            if game is not None and image and thumb.get('width',0)>=200:
                game.update(image=image,imageSource='Wikipédia',
                            imagePage='https://en.wikipedia.org/wiki/'+quote(page['title'].replace(' ','_')))

def enrich(games):
    fields=('image','heroImage','imageSource','imagePage','artChecked','summary','studio')
    previous={}
    for game in old_games:
        index=(game['title'],game['platform'])
        cached=previous.setdefault(index,{})
        if game.get('image') and (game.get('heroImage') or not cached.get('image')):
            cached.update({field:game[field] for field in fields if field in game})
        for field in ('summary','studio'):
            if game.get(field):cached[field]=game[field]
        if game.get('artChecked','')>cached.get('artChecked',''):
            cached['artChecked']=game['artChecked']
    for game in games:
        cached=previous.get((game['title'],game['platform']),{})
        game.update({field:cached[field] for field in fields if field in cached})

    candidates=[game for game in games if not game.get('heroImage') and
        (game['date']>=today.isoformat() or not game.get('image')) and
        game.get('artChecked','')<(today-dt.timedelta(days=7)).isoformat()]
    candidates.sort(key=lambda game:(
        abs((dt.date.fromisoformat(game['date'])-today).days)//14,
        -len(game['platform'].split(',')),
        game['date'],
    ))
    future=[game for game in candidates if game['date']>=today.isoformat()]
    recent=[game for game in candidates if game['date']<today.isoformat()]
    batch=future[:16]+recent[:8]
    with concurrent.futures.ThreadPoolExecutor(4) as executor:
        for game,art in zip(batch,executor.map(steam_art,batch)):
            game.update(art)
            game['artChecked']=today.isoformat()
    wiki_art([game for game in games if not game.get('image')])

games=[]
for year in range(today.year,(today+dt.timedelta(days=180)).year+1):
    link=f'https://en.wikipedia.org/wiki/List_of_video_games_released_in_{year}'
    page=get(link)
    for table in page.split('<table')[1:]:
        if 'Release date' not in table[:2500]:continue
        left=0
        for row in table.split('</table>')[0].split('<tr'):
            cells=re.findall(r'<td\b([^>]*)>(.*?)</td>',row,re.S)
            if not cells:continue
            if not left:
                props,cell=cells.pop(0)
                span=re.search(r'rowspan="(\d+)"',props)
                left=int(span[1]) if span else 1
                try:date=dt.datetime.strptime(clean(cell)+' '+str(year),'%B %d %Y').date()
                except ValueError:date=None
            left-=1
            if not date or not -15<=(date-today).days<=180 or len(cells)<2:continue
            title=clean(cells[0][1])
            platform=clean(cells[1][1]).replace('WIN','PC').replace('NS2','Switch 2').replace('NSW','Switch').replace('XBX/S','Xbox Series').replace('DROID','Android')
            platform=re.sub(r'\bNS\b','Switch',platform)
            if not re.search(r'PC|Switch|PS[45]|Xbox|iOS|Android|XBO',platform):continue
            target=re.search('href="(https://en.wikipedia.org/wiki/[^"]+)"',cells[0][1])
            games.append(dict(title=title,date=date.isoformat(),platform=platform,url=html.unescape(target[1]) if target else link,**context(cells)))
if not games or len(games)*2 < previous_size:
    raise RuntimeError('Coleta incompleta. Agenda anterior preservada.')
if games:
    enrich(games)
    describe(games)
    try:
        from agenda_links import enrich_links,steam_dates
        steam_dates(games)
        enrich_links(games,old_games,today)
    except Exception as error:
        print('Lojas indisponíveis, mantendo a agenda:',type(error).__name__)
    print(f'{len(games)} launches, {sum(bool(x.get("image")) for x in games)} with covers, '
          f'{sum(bool(x.get("heroImage")) for x in games)} with screenshots')
    destination.write_text(json.dumps(games,ensure_ascii=False,indent=1)+'\n')

    from saude import record
    record('agenda',len(games))
