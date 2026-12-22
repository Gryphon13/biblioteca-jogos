"""Consulta pontual das notas públicas. Rode na raiz do site, sem credenciais privadas."""
import datetime
import json
from pathlib import Path
import re
import subprocess
import time
import unicodedata
from urllib.parse import urlencode

agent = 'UniversoGryphon/1.0 (https://www.universogryphon.com.br)'
def get(url, *args):
    raw = subprocess.check_output(['curl','--fail','--silent','--max-time','15','-A',agent,*args,url])
    return json.loads(raw)

def public_rows():
    boot = Path('boot.js').read_text()
    base = re.search(r'supabaseUrl:\s*"([^"]+)"',boot)[1]
    key = re.search(r'publishableKey:\s*"([^"]+)"',boot)[1]
    return get(base+'/rest/v1/works?select=id,title,kind,creator,editions&published=eq.true&kind=in.(Livro,HQ,Mang%C3%A1,LP)', '-H','apikey: '+key)

def normalized(s):
    text = unicodedata.normalize('NFKD', s.casefold())
    return re.sub(r'[^a-z0-9]+',' ',''.join(c for c in text if not unicodedata.combining(c))).strip()

def album(w, known=None):
    title,artist=w['title'],w['creator']
    if not artist or '"' in title+artist:
        return
    url='https://musicbrainz.org/ws/2/release-group/'
    search='releasegroup:"'+title+'" AND artist:"'+artist+'"'
    def exact(r):
        credit=''.join(c['name']+c.get('joinphrase','') for c in r['artist-credit'])
        return normalized(credit)==normalized(artist) and normalized(r['title'])==normalized(title)
    if known:
        ident=known[0]
    else:
        time.sleep(1.35)
        rows=get(url+'?'+urlencode(dict(query=search,fmt='json',limit=10)))['release-groups']
        ids={r['id'] for r in rows if exact(r)}
        if len(ids)!=1:
            return
        ident=ids.pop()
    time.sleep(1.35)
    r=get(url+ident+'?inc=ratings+artist-credits&fmt=json')
    if exact(r):
        rating=r.get('rating') or {}
        return ident,rating.get('value'),rating.get('votes-count')

def books(batch):
    time.sleep(1.3)
    q='isbn:('+' OR '.join(batch)+')'
    url='https://openlibrary.org/search.json?'+urlencode(dict(q=q,fields='key,isbn,ratings_average,ratings_count,title',limit=100))
    docs=get(url)['docs']
    for isbn in batch:
        hits=[r for r in docs if isbn in r.get('isbn',[]) and re.fullmatch(r'/works/OL\d+W',r['key'])]
        if len(hits)==1:
            r=hits[0]
            yield isbn,(r['key'].split('/')[-1],r.get('ratings_average'),r.get('ratings_count'))

def run():
    rows=public_rows()
    today=datetime.date.today().isoformat()
    path=Path('referencias.json')
    data=json.loads(path.read_text()) if path.exists() else {}
    def record(key,result):
        if not result:
            return
        ident,score,count=result
        if score and 0<float(score)<=5 and count and int(count)>0:
            data[key]=[ident,round(float(score),2),int(count),today]
    codes=sorted({code for w in rows if w['kind']!='LP' for text in w['editions']
                  for code in re.findall(r'\bISBN(?:-1[03])?[: ]+(\d{13}|\d{9}[\dX])\b',text,re.I)})
    print(len(rows),'obras,',len(codes),'ISBN')
    for i in range(0,len(codes),25):
        try:
            for isbn,result in books(codes[i:i+25]):
                record(isbn,result)
        except (ValueError,KeyError,subprocess.CalledProcessError) as err:
            print('Falha no lote',i,type(err).__name__)
    print('ISBNs com nota',sum(k in data for k in codes))
    for w in rows:
        if w['kind']!='LP' or not w['creator']:
            continue
        try:
            key=w['creator']+' | '+w['title']
            record(key,album(w,data.get(key)))
        except (ValueError,KeyError,subprocess.CalledProcessError) as err:
            print('Falha no álbum',w['title'],type(err).__name__)
    if data:
        path.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=1)+'\n')
    print('Total de notas verificadas',len(data))
if __name__=='__main__':
    run()
