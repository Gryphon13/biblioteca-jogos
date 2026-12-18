import json, datetime as dt, urllib.parse as url
from pathlib import Path
from portal import get

dest=Path('data/store.json')
old=json.loads(dest.read_text()) if dest.exists() else {}
today=dt.date.today().isoformat()
raw=json.loads(get('https://store.steampowered.com/api/featuredcategories/?cc=br&l=brazilian'))
items={a['id']:a for k in ['coming_soon','new_releases','specials'] for a in raw[k]['items'] if a['type']==0}
q=dict(ids=[dict(appid=n) for n in items],context=dict(language='brazilian',country_code='BR'),data_request=dict(include_release=True,include_basic_info=True))
result=json.loads(get('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?'+url.urlencode({'input_json':json.dumps(q)})))
history=old.get('history',{})
games=[]
for item in result['response']['store_items']:
    if item.get('appid') not in items:continue
    a=items[item['appid']]
    stamp=item.get('release',{}).get('steam_release_date')
    date=dt.datetime.fromtimestamp(stamp,dt.timezone.utc).date().isoformat() if stamp else ''
    price=a.get('final_price') if a.get('currency')=='BRL' else None
    key=str(a['id'])
    if price is not None:
        log=history.setdefault(key,[])
        if not log or log[-1][1]!=price:log.append([today,price])
        history[key]=log[-90:]
    games.append(dict(title=a['name'],date=date,image=a['large_capsule_image'],url='https://store.steampowered.com/app/'+key+'/',id=key,price=price,discount=a['discount_percent'],platform='PC'))
if len(games)<5:raise ValueError('Incomplete store update')
dest.write_text(json.dumps(dict(games=games,history=history,updated=today),ensure_ascii=False,indent=1)+'\n')
print(len(games),sum(a['date']>=today for a in games),sum(a['discount']>0 for a in games))
