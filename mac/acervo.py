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
import subprocess
import tempfile
import urllib.request
import zipfile

HOME = Path.home()
LOCAL = HOME / 'Library/Application Support/Universo Gryphon'
CLOUD = HOME / 'Library/Mobile Documents/com~apple~CloudDocs'
TARGET = CLOUD / 'Universo Gryphon/Backups'
ENDPOINT = 'https://yasqxdskeawmpexwwmjj.supabase.co/functions/v1/ug-backup'
HELPER = HOME/'Applications/Backup do Grifo.app/Contents/MacOS/BackupGrifo'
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


def record(status, receipt):
    with tempfile.NamedTemporaryFile(mode='w',dir=status.parent,delete=False) as out:
        json.dump(receipt,out,ensure_ascii=False)
        out.flush()
        os.fsync(out.fileno())
    os.replace(out.name,status)


def reduced(last, receipt):
    # Uma queda de metade em uma coleção relevante, ou seu desaparecimento.
    prev={**last.get('tables',{}),'covers':last.get('covers',0)}
    sizes={**receipt['tables'],'covers':receipt.get('covers',0)}
    return sorted(k for k,n in prev.items() if n and
                  (sizes.get(k,0)==0 or n>=10 and sizes.get(k,0)*2<=n))


class ConfirmacaoPendente(Exception):
    pass


def acknowledge(receipt):
    key=(LOCAL/'backup.key').read_text().strip()
    payload=json.dumps(dict(action='saved',exportedAt=receipt['exportedAt'],
                            warning=bool(receipt.get('reduced')))).encode()
    request=urllib.request.Request(ENDPOINT,method='POST',data=payload,
            headers={'x-ug-backup':key,'Content-Type':'application/json'})
    with urllib.request.build_opener(NoRedirect).open(request,timeout=15) as reply:
        if reply.status!=204:
            raise ValueError('Confirmação pendente')


def transfer(file):
    # O auxiliar só recebe o ZIP e o nome. O Mac continua responsável pela chave.
    with file.open('rb') as source:
        subprocess.run([str(HELPER),'--copiar',file.name],stdin=source,check=True,timeout=120)


def drain(folder, current=None):
    pending=False
    for prior in sorted(folder.glob('Universo Gryphon *.zip')):
        if prior==current:
            continue
        try:
            validate(prior)
            transfer(prior)
            prior.unlink()
        except Exception:
            # Nunca remover um arquivo que não pôde ser lido ou entregue.
            pending=True
    return pending


def run(now,force=False):
    status=LOCAL/'resultado.json'
    try:
        last=json.loads(status.read_text()) if status.exists() else {}
    except (ValueError,OSError):
        last={}
    try:
        check=LOCAL/'verificar'
        staged=(LOCAL/'backup.bookmark').exists() or HELPER.exists() and LOCAL==HOME/'Library/Application Support/Universo Gryphon'
        if check.exists() and not staged:
            if not CLOUD.is_dir():
                raise OSError('iCloud Drive indisponível')
            TARGET.mkdir(parents=True,exist_ok=True,mode=0o700)
            with tempfile.NamedTemporaryFile(dir=TARGET) as probe:
                probe.write(b'OK')
                probe.flush()
            check.unlink()
        return backup(now,force,last,staged)
    except Exception as err:
        # Preservar data, arquivo e contagens válidas sem mascarar a falha atual.
        record(status,dict(last,ok=False,attempt=now.isoformat(),error=type(err).__name__))
        raise


def backup(now, force, last, staged=False):
    status=LOCAL/'resultado.json'

    cutoff=now.replace(hour=22,minute=0,second=0,microsecond=0)
    if now.hour<22:
        cutoff-=timedelta(days=1)
    # Uma execução matinal só cobre a janela da noite anterior.
    if (not force and (not staged or (last.get('assisted') and not (LOCAL/'verificar').exists()))
            and last.get('ok') and TABLES.issubset(last.get('tables',{}))
            and datetime.fromisoformat(last['saved'])>=cutoff):
        if staged and last.get('pendingOlder'):
            last['pendingOlder']=drain(LOCAL/'Pendentes')
            record(status,last)
        return
    if not staged and not CLOUD.is_dir():
        raise OSError('iCloud Drive indisponível')
    folder=LOCAL/'Pendentes' if staged else TARGET
    folder.mkdir(parents=True,exist_ok=True,mode=0o700)
    dest=folder/('Universo Gryphon '+str(now.date())+'.zip')
    if staged:
        # Preservar todas as noites pendentes. Um destino indisponível não
        # impede a criação de uma cópia nova na próxima janela.
        for old in sorted(folder.glob('Universo Gryphon *.zip'),reverse=True):
            try:
                if not force and datetime.fromisoformat(validate(old)['exportedAt'].replace('Z','+00:00'))>=cutoff:
                    dest=old
                    break
            except Exception:
                # A fila é independente. Um arquivo ilegível não trava outra noite.
                continue
        else:
            dest=dest.with_name(dest.stem+now.strftime(' %Hh%M%S')+'.zip')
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
                try:
                    found=validate(dest)
                    if datetime.fromisoformat(found['exportedAt'].replace('Z','+00:00'))>=cutoff:
                        receipt=found
                except (ValueError, KeyError, zipfile.BadZipFile):
                    pass
            if not receipt and dest.exists():
                dest=dest.with_name(dest.stem+now.strftime(' %Hh%M%S-%f')+'.zip')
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
        if datetime.fromisoformat(receipt['exportedAt'].replace('Z','+00:00'))<cutoff:
            raise ValueError('Cópia desatualizada')
        with tempfile.NamedTemporaryFile(dir=folder,delete=False) as f:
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
    receipt.update(ok=True,assisted=staged,day=str(now.date()),saved=now.isoformat(),file=dest.name)
    baseline=last.get('baseline', {k:last[k] for k in ('tables','covers') if k in last})
    receipt['reduced']=reduced(baseline,receipt)
    if receipt['reduced']:
        receipt['baseline']=baseline
        print('Atenção: queda no volume da cópia. Confira a anterior.',file=sys.stderr)
    receipt['attempt']=now.isoformat()
    if receipt['exportedAt']:
        # Só confirmar depois da leitura integral do arquivo definitivo.
        if validate(dest)['exportedAt']!=receipt['exportedAt']:
            raise ValueError('Cópia local divergente')
        if staged:
            transfer(dest)
            (LOCAL/'verificar').unlink(missing_ok=True)
        last.clear()
        last.update(receipt)
        try:
            acknowledge(receipt)
        except Exception as err:
            raise ConfirmacaoPendente() from err
    if staged:
        # A confirmação do servidor se refere à mais recente. As anteriores
        # só saem da fila após a cópia com releitura byte por byte.
        receipt['pendingOlder']=drain(folder,dest)
        local_name='Copia-para-revisao.zip' if receipt['reduced'] else 'Ultima-copia-validada.zip'
        dest.replace(LOCAL/local_name)
    record(status,receipt)
    print(json.dumps(receipt,ensure_ascii=False))


if __name__=='__main__':
    os.umask(0o077)
    now=datetime.now(BR)
    with (LOCAL/'lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        try:
            run(now,'--agora' in sys.argv)
        except Exception as err:
            print(now.isoformat(),type(err).__name__,getattr(err,'code',''),getattr(err,'errno',''),file=sys.stderr)
            sys.exit(1)
