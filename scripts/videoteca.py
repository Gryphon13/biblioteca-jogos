"""Usa somente o catálogo público. As observações privadas nunca entram na edição."""
import json
import re
from pathlib import Path
from urllib.request import Request, urlopen


def active():
    boot=Path('boot.js').read_text()
    base=re.search(r'supabaseUrl:"(https://[a-z0-9]+\.supabase\.co)"',boot)[1]
    key=re.search(r'publishableKey:"(sb_publishable_[\w-]+)"',boot)[1]
    req=Request(base+'/rest/v1/ug_channels?state=eq.active&select=*&order=name',headers={'apikey':key})
    with urlopen(req,timeout=12) as response:
        rows=json.load(response)
    return {r['name']:r for r in rows if re.fullmatch(r'UC[\w-]{22}',r['channel'],re.ASCII)}


def merge_archive(prior, config):
    path=Path('data/videoteca.json')
    archive=json.loads(path.read_text()) if path.exists() else {}
    for item in prior.values():
        if not item.get('video') or item['source'] not in config:continue
        video=item['url'].split('v=')[-1]
        if not re.fullmatch(r'[\w-]{11}',video,re.ASCII):continue
        if item.get('short'):
            archive.pop(video,None)
            continue
        archive[video]=[item['source'],item['title'],item['date'][:10],bool(item.get('live'))]
    path.write_text(json.dumps(archive,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
