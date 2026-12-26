"""Cópia privada do conteúdo sincronizado do Universo Gryphon para iCloud Drive."""
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
import hashlib
import re
import csv
import fcntl
import io
import json
import os
import sys
import tempfile
import urllib.request
import zipfile

HOME = Path.home()
LOCAL = HOME / 'Library/Application Support/Universo Gryphon'
CLOUD = HOME / 'Library/Mobile Documents/com~apple~CloudDocs'
TARGET = CLOUD / 'Universo Gryphon/Backups'
ENDPOINT = 'https://yasqxdskeawmpexwwmjj.supabase.co/functions/v1/ug-backup'
BR = ZoneInfo('America/Sao_Paulo')
TABLES = set('games works cp_articles cp_desk cp_history cp_images picks pinned_news ug_channels ug_connections ug_divulgacao ug_hidden_video ug_links ug_market_links ug_news_sources ug_story_captions ug_watch ug_extra ug_grifos ug_grifo_desk ug_grifo_history ug_mira ug_editorial_links ug_rank_versions ug_letter_issues ug_letter_history ug_envios ug_wa_groups cp_replies own_contributions'.split())


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError('Destino inesperado')


def validate(path, *, previous=False):
    with zipfile.ZipFile(path) as archive:
        names=set(archive.namelist())
        if archive.testzip() or len(names)!=len(archive.namelist()):
            raise ValueError('ZIP inválido')
        doc = json.loads(archive.read('universo.json'))
        data = doc['data']
        counts = {k:len(rows) for k,rows in data.items()}
        if (doc['format']!='universo-gryphon-2' or not (TABLES-({'ug_extra','ug_grifos','ug_grifo_desk','ug_grifo_history'} if previous else set())).issubset(counts) or counts!=doc['counts']
                or not counts['works'] or not counts['games']):
            raise ValueError('Tabelas incompletas')
        files=set()
        paths=set()
        for obj in doc['covers']:
            file=obj['file']
            if (not re.fullmatch(r'covers/[0-9]{6}\.(jpg|png|webp|bin)',file)
                or file in files or obj['name'] in paths or '\\' in obj['name']
                or any(p in ('','.','..') for p in obj['name'].split('/'))):
                raise ValueError('Caminho inválido')
            files.add(file)
            paths.add(obj['name'])
            raw=archive.read(file)
            if len(raw)!=obj['size'] or hashlib.sha256(raw).hexdigest()!=obj['sha256']:
                raise ValueError('Imagem incompleta')
        w = data['works']
        expected = {
            'Todas-as-fichas':len(w),
            'Jogos':sum(not x['data'].get('deletedAt') for x in data['games']),
            'LPs':sum(x['kind']=='LP' and x['collected'] for x in w),
            'Leituras':sum(x['kind'] in ['Livro','Mangá','HQ'] and x['collected'] for x in w),
            'Jogos-de-mesa':sum(x['kind'] in ['Board game','RPG de mesa'] and x['collected'] for x in w),
            'Indicacoes':sum(x['recommended'] for x in w),
            'Contraponto':counts['cp_desk'],
            'Grifo-nosso':counts['picks']}
        if names!=files|{name+'.csv' for name in expected}|{'universo.json','LEIA-ME.txt'}:
            raise ValueError('Arquivos inesperados')
        for name,n in expected.items():
            rows = csv.reader(io.StringIO(archive.read(name+'.csv').decode('utf-8-sig'),newline=''),delimiter=';',strict=True)
            width = len(next(rows))
            if sum(1 for row in rows if len(row)==width)!=n:
                raise ValueError('Planilha incompleta')
        return dict(covers=len(files),tables=counts,exportedAt=doc['exportedAt'],rows=expected,images=counts['cp_images'],history=counts['cp_history'])


def run(now, force=False):
    status=LOCAL/'resultado.json'
    last = json.loads(status.read_text()) if status.exists() else {}
    cutoff=now.replace(hour=22,minute=0,second=0,microsecond=0)
    if now.hour<22:
        cutoff-=timedelta(days=1)
    # Uma execução matinal só cobre a janela da noite anterior.
    if (not force and last.get('ok') and TABLES.issubset(last.get('tables',{}))
            and datetime.fromisoformat(last['saved'])>=cutoff):
        return
    if not CLOUD.is_dir():
        raise OSError('iCloud Drive indisponível')
    TARGET.mkdir(parents=True,exist_ok=True,mode=0o700)
    dest=TARGET/('Universo Gryphon '+str(now.date())+'.zip')
    receipt=None
    if dest.exists():
        if not force:
            try:
                found=validate(dest)
                if datetime.fromisoformat(found['exportedAt'].replace('Z','+00:00'))>=cutoff:
                    receipt=found
            except (ValueError, KeyError, zipfile.BadZipFile):
                pass  # Preservar o ZIP antigo e gerar outra cópia.
        if not receipt:
            suffix=now.strftime('%Hh%M%S') if force or now.hour<22 else '22h'
            dest=dest.with_name(dest.stem+' '+suffix+'.zip')
            if dest.exists() and not force:
                receipt=validate(dest)
                if datetime.fromisoformat(receipt['exportedAt'].replace('Z','+00:00'))<cutoff:
                    raise ValueError('Horário inesperado no ZIP da noite')
    if receipt is None:
        key=(LOCAL/'backup.key').read_text().strip()
        request=urllib.request.Request(ENDPOINT,method='POST',data=b'{}',
            headers={'x-ug-backup':key,'Content-Type':'application/json'})
        opener=urllib.request.build_opener(NoRedirect)
        with opener.open(request,timeout=100) as reply:
            if reply.status!=200 or reply.headers.get_content_type()!='application/zip':
                raise ValueError('Resposta inesperada')
            payload=reply.read()
        receipt=validate(io.BytesIO(payload))
        with tempfile.NamedTemporaryFile(dir=TARGET,delete=False) as f:
            tmp=Path(f.name)
            f.write(payload)
            f.flush()
            os.fsync(f.fileno())
        try:
            if dest.exists():
                raise FileExistsError()
            tmp.rename(dest)
        finally:
            tmp.unlink(missing_ok=True)
    receipt.update(ok=True,day=str(now.date()),saved=now.isoformat(),file=dest.name)
    status.write_text(json.dumps(receipt,ensure_ascii=False))
    print(json.dumps(receipt,ensure_ascii=False))


if __name__=='__main__':
    os.umask(0o077)
    now=datetime.now(BR)
    with (LOCAL/'lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        try:
            check=LOCAL/'verificar'
            if check.exists():
                dest=TARGET/('Universo Gryphon '+str(now.date())+'.zip')
                if dest.exists():
                    validate(dest)
                with tempfile.NamedTemporaryFile(dir=TARGET) as probe:
                    probe.write(b'OK')
                    probe.flush()
                check.unlink()
                print(now.isoformat(),'Pasta do iCloud verificada')
            run(now,'--agora' in sys.argv)
        except Exception as err:
            print(now.isoformat(),type(err).__name__,getattr(err,'code',''),getattr(err,'errno',''),file=sys.stderr)
            sys.exit(1)
