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
import urllib.error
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
        return dict(covers=len(files),active_games=expected['Jogos'],tables=counts,exportedAt=doc['exportedAt'],rows=expected,images=counts['cp_images'],history=counts['cp_history'])


def record(status, receipt):
    with tempfile.NamedTemporaryFile(mode='w',dir=status.parent,delete=False) as out:
        json.dump(receipt,out,ensure_ascii=False)
        out.flush()
        os.fsync(out.fileno())
    os.replace(out.name,status)


GROUPS = TABLES | {'covers','active_games'}


def volumes(receipt):
    # Antes da ug157, a referência guardava tabelas aninhadas e o número
    # de jogos ativos só aparecia na contagem de linhas da planilha.
    tables=receipt.get('tables')
    values=dict(tables) if isinstance(tables,dict) else {}
    values.update(receipt)
    if 'active_games' not in values and isinstance(receipt.get('rows'),dict):
        values['active_games']=receipt['rows'].get('Jogos')
    return {k:v for k,v in values.items() if k in GROUPS and type(v) is int and v>=0}


def reference(last):
    if last.get('confirming'):
        return last['baseline']
    source=last.get('baseline',{} if last.get('error')=='ConfirmacaoPendente' else last)
    baseline=volumes(source) if isinstance(source,dict) else {}
    good=LOCAL/'Ultima-copia-validada.zip'
    if baseline.keys()!=GROUPS and good.is_file():
        try:
            baseline={**volumes(validate(good,previous=True)),**baseline}
        except Exception:
            # Referência incompleta. O servidor consulta seu próprio histórico.
            pass
    return baseline


def reduced(last, receipt):
    sizes=volumes(receipt)
    return sorted(k for k,n in volumes(last).items() if n and
                  (sizes.get(k,0)==0 or n>=10 and sizes.get(k,0)*2<=n))


class ConfirmacaoPendente(Exception):
    pass


def acknowledge(receipt):
    key=(LOCAL/'backup.key').read_text().strip()
    counts=volumes(receipt)
    if counts.keys()!=GROUPS:
        raise ValueError('Contagens incompletas')
    payload=json.dumps(dict(action='saved',exportedAt=receipt['exportedAt'],counts=counts,
                            baseline=receipt['baseline'],warning=bool(receipt['reduced']))).encode()
    request=urllib.request.Request(ENDPOINT,method='POST',data=payload,
            headers={'x-ug-backup':key,'Content-Type':'application/json'})
    with urllib.request.build_opener(NoRedirect).open(request,timeout=15) as reply:
        if reply.status!=200 or reply.headers.get_content_type()!='application/json':
            raise ValueError('Confirmação pendente')
        answer=json.loads(reply.read())
    baseline=answer['baseline']
    drops=answer['reduced']
    hold=answer['hold']
    if (answer['exportedAt']!=receipt['exportedAt'] or type(hold) is not bool
            or not isinstance(drops,list) or len(set(drops))!=len(drops) or not GROUPS.issuperset(drops)
            or not isinstance(baseline,dict) or baseline.keys()!=GROUPS
            or any(type(n) is not int or n<0 for n in baseline.values())
            or any(baseline[k]!=counts[k] for k in GROUPS-set(drops))
            or drops and not hold):
        raise ValueError('Confirmação divergente')
    return dict(baseline=baseline,reduced=sorted(drops),hold=hold)


def transfer(file):
    # O auxiliar só recebe o ZIP e o nome. O Mac continua responsável pela chave.
    with file.open('rb') as source:
        subprocess.run([str(HELPER),'--copiar',file.name],stdin=source,check=True,timeout=120)


def run(now,force=False):
    status=LOCAL/'resultado.json'
    try:
        last=json.loads(status.read_text()) if status.exists() else {}
        if not isinstance(last,dict):
            last={}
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


def timestamp(value):
    result=datetime.fromisoformat(value.replace('Z','+00:00'))
    if result.tzinfo is None:
        raise ValueError('Data sem fuso horário')
    return result


def obtain(folder, now, cutoff, staged, force):
    dest=folder/('Universo Gryphon '+str(now.date())+'.zip')
    if staged:
        dest=dest.with_name(dest.stem+now.strftime(' %Hh%M%S')+'.zip')
    elif dest.exists():
        suffix=now.strftime('%Hh%M%S') if force or now.hour<22 else '22h'
        dest=dest.with_name(dest.stem+' '+suffix+'.zip')
    if dest.exists():
        dest=dest.with_name(dest.stem+now.strftime(' %Hh%M%S-%f')+'.zip')
    key=(LOCAL/'backup.key').read_text().strip()
    request=urllib.request.Request(ENDPOINT,method='POST',data=b'{}',
        headers={'x-ug-backup':key,'Content-Type':'application/json'})
    opener=urllib.request.build_opener(NoRedirect)
    with opener.open(request,timeout=100) as reply:
        if reply.status!=200 or reply.headers.get_content_type()!='application/zip':
            raise ValueError('Resposta inesperada')
        payload=reply.read()
    receipt=validate(io.BytesIO(payload))
    if timestamp(receipt['exportedAt'])<cutoff:
        raise ValueError('Cópia desatualizada')
    f=tempfile.NamedTemporaryFile(dir=folder,delete=False)
    tmp=Path(f.name)
    try:
        with f:
            f.write(payload)
            f.flush()
            os.fsync(f.fileno())
        # Criação exclusiva, sem substituir outra cópia com o mesmo nome.
        if staged:
            os.link(tmp,dest)
        else:
            # O iCloud Drive pode não permitir links físicos. Reservar o nome.
            with dest.open('xb'):
                tmp.replace(dest)
    finally:
        tmp.unlink(missing_ok=True)
    if validate(dest)!=receipt:
        raise ValueError('Cópia local divergente')
    return dest,receipt


def backup(now, force, last, staged=False):
    status=LOCAL/'resultado.json'
    cutoff=now.replace(hour=22,minute=0,second=0,microsecond=0)
    if now.hour<22:
        cutoff-=timedelta(days=1)
    if not staged and not CLOUD.is_dir():
        raise OSError('iCloud Drive indisponível')
    folder=LOCAL/'Pendentes' if staged else TARGET
    folder.mkdir(parents=True,exist_ok=True,mode=0o700)
    # Migrar inclusive a confirmação interrompida na versão anterior.
    waiting=last.get('confirming') or last.get('error')=='ConfirmacaoPendente'
    confirmed=last.get('confirmedAt')
    if not waiting and not confirmed:
        confirmed=last.get('exportedAt')
    try:
        recent=timestamp(confirmed or last.get('saved',''))>=cutoff
    except (ValueError,AttributeError):
        confirmed=None
        recent=False
    done=(recent and not force and not waiting and last.get('ok') and TABLES.issubset(last.get('tables',{}))
          and (not staged or last.get('assisted') and not (LOCAL/'verificar').exists()))
    if done and not staged and not last.get('directPending'):
        return
    direct=set(last.get('directPending',[]))
    if waiting and not last.get('assisted'):
        direct.add(last['file'])
    files={TARGET/name for name in direct if re.fullmatch(r'Universo Gryphon [0-9h -]+[.]zip',name)}
    if staged:
        files.update(folder.glob('Universo Gryphon *.zip'))
    elif not force:
        files.update(folder.glob('Universo Gryphon '+str(now.date())+'*.zip'))
    queue=[]
    pending=False
    for path in sorted(files):
        try:
            if path.is_symlink():
                raise ValueError('Arquivo indireto')
            receipt=validate(path)
            at=timestamp(receipt['exportedAt'])
            if at>now+timedelta(minutes=1):
                raise ValueError('Data futura')
            if path.parent==TARGET and path.name not in direct and at<cutoff:
                continue
            queue.append((at,path,receipt))
        except Exception:
            # Uma cópia ilegível fica separada e não bloqueia outra noite.
            pending=True
    current=any(at>=cutoff for at,path,item in queue)
    failure=None
    if force or not done and not current:
        try:
            path,item=obtain(folder,now,cutoff,staged,force)
            queue.append((timestamp(item['exportedAt']),path,item))
        except Exception as err:
            failure=err  # Ainda tentar a entrega das anteriores.
    # Em empate a confirmação pendente tem prioridade.
    queue.sort(key=lambda row:(row[0],row[1].name!=last.get('file')))
    blocked=delivery_blocked=False
    for at,path,item in queue:
        assisted=path.parent!=TARGET
        if assisted:
            try:
                transfer(path)
                (LOCAL/'verificar').unlink(missing_ok=True)
            except Exception as err:
                pending=True
                # Uma noite não entregue pode conter uma queda já revertida.
                # Continuar coletando, sem confirmar fora da ordem.
                if not confirmed or at>timestamp(confirmed):
                    delivery_blocked=True
                    failure=err
                continue
        else:
            direct.add(path.name)
        if confirmed and at<=timestamp(confirmed):
            # Uma entrega antiga nunca volta a ser a referência.
            if assisted:
                if ('hold' in last and last.get('file')==path.name and last.get('exportedAt')==item['exportedAt']
                        and volumes(last)==volumes(item)):
                    promote(path,last)
                    last['ok']=True
                    last.pop('error',None)
                else:
                    path.unlink()
            direct.discard(path.name)
            continue
        if delivery_blocked or blocked or waiting and (path.name!=last['file'] or item['exportedAt']!=last['exportedAt']):
            pending=True
            continue
        if waiting and not volumes(last).items()<=volumes(item).items():
            blocked=True
            continue
        baseline=reference(last)
        # O servidor é o único que pode encerrar um aviso já registrado.
        drops=sorted(set(reduced(baseline,item)).union(last.get('reduced',[])))
        item.update(ok=False,assisted=assisted,day=str(now.date()),saved=now.isoformat(),
                    file=path.name,baseline=baseline,reduced=drops,attempt=now.isoformat(),
                    confirming=True,confirmedAt=confirmed,hold=True,directPending=sorted(direct))
        last.clear()
        last.update(item)
        record(status,last)
        try:
            result=acknowledge(item)
        except Exception as err:
            if isinstance(err,urllib.error.HTTPError) and err.code==409:
                # Outro Mac já confirmou uma cópia mais recente.
                result=dict(superseded=True,hold=True)
            else:
                blocked=True
                continue
        waiting=False
        confirmed=item['exportedAt']
        direct.discard(path.name)
        last.update(result,ok=True,confirming=False,confirmedAt=confirmed,directPending=sorted(direct))
        record(status,last)
        if assisted:
            promote(path,last)
        if last['hold'] or last['reduced']:
            print('Atenção: confira a cópia anterior e o aviso no site.',file=sys.stderr)
    last.update(pendingOlder=pending,directPending=sorted(direct))
    if blocked or waiting:
        raise ConfirmacaoPendente()
    if failure:
        raise failure
    if queue:
        record(status,last)
        print(json.dumps(last,ensure_ascii=False))


def promote(path, receipt):
    name='Copia-para-revisao.zip' if receipt['hold'] else 'Ultima-copia-validada.zip'
    path.replace(LOCAL/name)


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
