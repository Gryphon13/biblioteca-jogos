"""Import CC0 Metacritic snapshots and MIT completion times. See README for archives."""
import csv,io,json,re,unicodedata,zipfile,sys
from collections import defaultdict
from pathlib import Path

def norm(s):
    return re.sub('[^a-z0-9]','',unicodedata.normalize('NFD',s.lower().replace('&','and')))
def rows(f,file=None):
    z=zipfile.ZipFile(f)
    return csv.DictReader(io.TextIOWrapper(z.open(file or z.namelist()[0]),encoding='utf-8-sig'))
def score(x,scale=1):
    try:
        n=float(x)/scale
        return round(n,1) if 0<=n<=100 else None
    except ValueError:return None
games=json.loads(Path('data/games.json').read_text())
wanted={norm(g['title']) for g in games}
out=defaultdict(dict)
plats={'Nintendo Switch':'Switch','PlayStation 5':'PS5','PlayStation 4':'PS4','PlayStation 3':'PS3','PlayStation Vita':'PS Vita','Switch':'Switch','Nintendo Switch 2':'Switch 2'}
def put(name,platform,c,u,year):
    k=norm(name)
    if k not in wanted or not platform or not c:return
    out[k].setdefault('scores',{})[platform]=[int(c),u if u and u<=10 else None,year]
for r in rows(sys.argv[1]):
    put(r['name'],plats.get(r['platform'].strip()),score(r['meta_score']),score(r['user_review']),2021)
for p in ['PS4','PS5','Switch']:
    for r in rows(sys.argv[2],'01_'+p.lower()+'_details.csv'):
        put(r['Name'],p,score(r['Metascore']),score(r['Userscore']),2023)
for r in rows(sys.argv[3],'games.csv'):
    k=norm(r['title'])
    if k not in wanted:continue
    # The 2025 dataset only supplies the audience score across platforms.
    put(r['title'],'Geral',score(r['metascore']),score(r['userscore'],10),2025)
    ps=r['platforms'].split(',');ms=r['platform_metascores'].split(',')
    if len(ps)==len(ms):
        for p,m in zip(ps,ms):
            p=plats.get(p.strip())
            if p and p not in out[k].get('scores',{}):put(r['title'],p,score(m),None,2025)
for r in rows(sys.argv[4]):
    k=norm(r['name'])
    if k not in wanted or r['type']!='game':continue
    if k=='godofwar' and r['release_year']=='2005':k='godofwar2005'
    if 'year' in out[k]:continue
    out[k].update(year=r['release_year'],genres=r['genres'],studio=r['developer'],main=r['main_story'],full=r['completionist'],hltb=r['id'])
print('matches',len(out),'scores',sum('scores' in v for v in out.values()))
Path('data/catalog.json').write_text(json.dumps(out,ensure_ascii=False,indent=1)+'\n')
