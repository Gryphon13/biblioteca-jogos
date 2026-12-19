import datetime as dt
import json
import urllib.parse as url
from portal import get
from lojas import refresh
from sinopses import steam_info

def steam():
    raw=json.loads(get('https://store.steampowered.com/api/featuredcategories/?cc=br&l=brazilian'))
    items={a['id']:a for k in ['coming_soon','new_releases','specials'] for a in raw[k]['items'] if a['type']==0}
    q=dict(ids=[dict(appid=n) for n in items],context=dict(language='brazilian',country_code='BR'),data_request=dict(include_release=True,include_basic_info=True))
    result=json.loads(get('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?'+url.urlencode({'input_json':json.dumps(q)})))
    games=[]
    for item in result['response']['store_items']:
        if item.get('appid') not in items:continue
        a=items[item['appid']]
        stamp=item.get('release',{}).get('steam_release_date')
        date=dt.datetime.fromtimestamp(stamp,dt.timezone.utc).date().isoformat() if stamp else ''
        price=a.get('final_price') if a.get('currency')=='BRL' else None
        key=str(a['id'])
        games.append(dict(title=a['name'],date=date,image=a['large_capsule_image'],url='https://store.steampowered.com/app/'+key+'/',id=key,price=price,discount=a['discount_percent'],platform='PC',**steam_info(item)))
    if len(games)<5:raise ValueError('Incomplete store update')
    return games

if __name__=='__main__':
    refresh(steam)
