"""Resumo curto de jogos identificados por appid ou pelo artigo da agenda."""
import json
import re
import subprocess
from urllib.parse import urlencode, urlsplit, unquote
from portal import get, clean, excerpt

def summary(text,title):
    # A legenda precisa de uma frase inteira, ainda que a prévia de notícias seja menor.
    body=re.sub(r'(?<=[!?\.])(?=[A-ZÁÉÍÓÚ])',' ',clean(text or ''))
    parts=re.split(r'(?<=[.!?])\s+',body)
    for part in parts:
        if (12<=len(part)<=180 and part.endswith(('.','!','?')) and '…' not in part
                and '...' not in part and excerpt(part,title)):
            return part
    return excerpt(body,title)

def steam_info(item):
    info=item.get('basic_info') or item
    devs=', '.join(d if isinstance(d,str) else d.get('name','') for d in info.get('developers',[]))
    return dict(summary=summary(info.get('short_description'), item['name']), studio=devs)

GENRES={'Sports':'Esporte','Action RPG':'RPG de ação','Party':'Jogo de festa','Action':'Ação',
        'Adventure':'Aventura','Simulation':'Simulação','Life sim':'Simulação de vida',
        'Platformer':'Plataforma','Racing':'Corrida','Horror':'Terror','Puzzle':'Quebra-cabeça',
        'Fighting':'Luta','TPS':'Tiro em terceira pessoa','Rougelike':'Roguelike',
        'PCA':'Aventura point-and-click','Dating sim':'Simulação de encontros',
        'Scrolling shooter (horizontal)':'Tiro com rolagem horizontal',
        'Scrolling shooter (vertical)':'Tiro com rolagem vertical'}

def context(cells):
    if len(cells)<6 or any('rowspan' in attrs for attrs,_ in cells[:4]):return {}
    genre,studio=[clean(raw) for _,raw in cells[3:5]]
    if not studio or studio.startswith(('[','—')) or len(studio)>100:return {}
    genre='' if genre.startswith('—') else ', '.join(GENRES.get(t,t) for t in genre.split(', '))
    return dict(context=' · '.join(v for v in [genre,studio] if v))

def describe(games):
    apps={}
    pages={}
    for game in games:
        if game.get('summary') and not game['summary'].endswith(('…','...')):continue
        page=game.get('imagePage') or game['url']
        app=re.fullmatch(r'https://store\.steampowered\.com/app/(\d+)/?',page)
        if app:
            apps.setdefault(int(app[1]),[]).append(game)
        parsed=urlsplit(game['url'])
        if parsed.hostname=='en.wikipedia.org' and parsed.path.startswith('/wiki/') and not parsed.fragment:
            title=unquote(parsed.path[6:]).replace('_',' ')
            if not title.startswith('List of '):pages.setdefault(title,[]).append(game)
    for start in range(0,len(apps),20):
        ids=list(apps)[start:start+20]
        q=dict(ids=[dict(appid=k) for k in ids],context=dict(language='brazilian',country_code='BR'),data_request=dict(include_basic_info=True))
        try:
            data=json.loads(get('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?'+urlencode({'input_json':json.dumps(q)})))
            for item in data['response']['store_items']:
                for game in apps.get(item.get('appid'),[]):
                    info=steam_info(item)
                    if info['summary']:game.update(info)
        except (ValueError,KeyError,subprocess.SubprocessError):continue
    titles=[name for name,rows in pages.items() if not rows[0].get('summary')]
    for start in range(0,len(titles),15):
        batch=titles[start:start+15]
        q=dict(action='query',format='json',formatversion=2,prop='extracts|pageprops',exintro=1,explaintext=1,exlimit=len(batch),exchars=480,titles='|'.join(batch))
        try:
            data=json.loads(get('https://en.wikipedia.org/w/api.php?'+urlencode(q)))
            for page in data['query']['pages']:
                if 'disambiguation' in page.get('pageprops',{}):continue
                body=page.get('extract','')
                if not re.search(r'\b(game|expansion|remake|platformer|shooter|sequel)\b',body,re.I):continue
                for game in pages.get(page['title'],[]):
                    game['summary']=summary(body,game['title'])
        except (ValueError,KeyError,subprocess.SubprocessError):continue
