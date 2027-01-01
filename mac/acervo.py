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
# O programa instalado roda sozinho. O teste de contrato compara esta lista com export.js.
COLUMNS = {
    'cp_articles': set('id status content published_at updated_at revision'.split()),
    'cp_desk': set('id revision base content status changed_at synced_at synced_revision substack_id conflict resolved'.split()),
    'cp_history': set('id revision content status changed_at'.split()),
    'cp_images': set('article position jpeg'.split()),
    'ug_grifos': set('id content revision published_at updated_at featured'.split()),
    'ug_grifo_desk': set('id content revision updated_at'.split()),
    'ug_grifo_history': set('id content revision updated_at'.split()),
    'ug_extra': set('id title body alt jpeg revision published_at updated_at featured'.split()),
    'ug_letter_issues': set('week version subject body layout approved sent_count'.split()),
    'ug_letter_history': set('week version saved subject body layout'.split()),
    'ug_rank_versions': set('post revision content saved_at'.split()),
    'ug_envios': set('post revision state due updated link collaboration manual archive'.split()),
    'ug_wa_groups': set('code name active'.split()),
    'cp_replies': set('id article reply'.split()),
    'own_contributions': set('id entry target title kind alias message score link cover created_at approved_at'.split()),
    'games': set('id data updated_at'.split()),
    'picks': set('id work_id quote picked_at'.split()),
    'pinned_news': set('url title source image summary date pinned_at display_order annotation'.split()),
    'ug_channels': set('channel name area topic state priority shorts lives language priority_videos'.split()),
    'ug_connections': set('id origin imdb candidate relation target state modality automatic found_at'.split()),
    'ug_divulgacao': set('id content status revision updated_at approved_at'.split()),
    'ug_editorial_links': set('url title source area image image_frame archive_video video date slot featured_at annotation'.split()),
    'ug_mira': set('id escolhas dismissed extras'.split()),
    'ug_hidden_video': set('work video'.split()),
    'ug_links': set('slug title target kind active expires created updated origin custom'.split()),
    'ug_market_links': set('id key label url'.split()),
    'ug_news_sources': set('name language priority'.split()),
    'ug_story_captions': set('post caption'.split()),
    'ug_watch': set('key title platform target condition notified_at created_at'.split()),
    'works': set('id kind title creator cover link editions rating description published collected genres reference_cover recommended watched watch_status personal_note personal_mark external_score score_url score_date services watch_url services_date'.split()),
}
TABLES = set(COLUMNS)
BOOK_HEADER = 'Título;Tipo;Autor;Edições;Gêneros;Nota;Anotações;Descrição;Link;Capa;Capa de referência;Acervo;Indicação;Publicado;Assistido;Situação;Serviços;Assistir;Referência;ID'.split(';')
HEADERS = {
    'Jogos': 'Título;Plataforma;Console;Formato;Status;Prioridade;Nota;Campanha;Expansões;Anotações;Troféus;Capa;ID'.split(';'),
    'LPs': BOOK_HEADER,
    'Leituras': BOOK_HEADER,
    'Jogos-de-mesa': BOOK_HEADER,
    'Indicacoes': BOOK_HEADER,
    'Todas-as-fichas': BOOK_HEADER,
    'Contraponto': 'Título;Situação;Original;Ampliação;Música;Artista;YouTube;Spotify;Tidal;Substack;ID'.split(';'),
    'Grifo-nosso': 'Data;Obra;Frase;ID'.split(';'),
}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError('Destino inesperado')


def validate(path, *, previous=False):
    with zipfile.ZipFile(path) as archive:
        # zipfile tolera prefixos arbitrários. O auxiliar só entrega ZIPs
        # iniciados pelo cabeçalho do primeiro arquivo.
        archive.fp.seek(0)
        if archive.fp.read(4)!=b'PK\x03\x04':
            raise ValueError('Assinatura do ZIP inválida')
        names=set(archive.namelist())
        if archive.testzip() or len(names)!=len(archive.namelist()):
            raise ValueError('ZIP inválido')
        doc = json.loads(archive.read('universo.json'))
        if not isinstance(doc,dict) or set(doc)!={'format','covers','exportedAt','counts','data'}:
            raise ValueError('Manifesto inesperado')
        timestamp(doc['exportedAt'])
        data = doc['data']
        # A cópia anterior pode ser de antes dos Grifos. Tabelas estranhas
        # ao exportador nunca entram, nem se as contagens forem coerentes.
        optional={'ug_extra','ug_grifos','ug_grifo_desk','ug_grifo_history'} if previous else set()
        if not isinstance(data,dict) or not TABLES-optional <= data.keys() <= TABLES:
            raise ValueError('Tabelas ausentes ou inesperadas')
        if not all(isinstance(rows,list) for rows in data.values()):
            raise ValueError('Formato de tabela inválido')
        for table, rows in data.items():
            if any(not isinstance(row,dict) or row.keys()-COLUMNS[table] or
                   (not previous and row.keys()!=COLUMNS[table] and not
                    (table=="ug_envios" and row.keys()==COLUMNS[table]-{"archive"})) for row in rows):
                raise ValueError('Colunas inesperadas em '+table)
        counts = {k:len(rows) for k,rows in data.items()}
        if (doc['format']!='universo-gryphon-2' or counts!=doc['counts']
                or any(type(v) is not int for v in doc['counts'].values())
                or not counts['works'] or not counts['games']):
            raise ValueError('Tabelas incompletas')
        if not isinstance(doc['covers'],list):
            raise ValueError('Lista de imagens inválida')
        files=set()
        paths=set()
        for obj in doc['covers']:
            if not isinstance(obj,dict) or obj.keys()-{'file','name','type','size','sha256'}:
                raise ValueError('Descrição de imagem inesperada')
            if not previous and set(obj)!={'file','name','type','size','sha256'}:
                raise ValueError('Descrição de imagem incompleta')
            file=obj['file']
            if (not re.fullmatch(r'covers/[0-9]{6}\.(jpg|png|webp|bin)',file)
                or file in files or obj['name'] in paths or '\\' in obj['name']
                or any(p in ('','.','..') for p in obj['name'].split('/'))):
                raise ValueError('Caminho inválido')
            files.add(file)
            paths.add(obj['name'])
            raw=archive.read(file)
            if type(obj['size']) is not int or len(raw)!=obj['size'] or hashlib.sha256(raw).hexdigest()!=obj['sha256']:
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
            raw=archive.read(name+'.csv')
            limit=csv.field_size_limit(max(csv.field_size_limit(),len(raw)))
            try:
                rows=csv.reader(io.StringIO(raw.decode('utf-8-sig'),newline=''),delimiter=';',strict=True)
                header=next(rows,[])
                if not header or (not previous and header!=HEADERS[name]):
                    raise ValueError('Colunas da planilha inesperadas')
                count=0
                for row in rows:
                    if len(row)!=len(header):
                        raise ValueError('Linha de planilha inesperada')
                    count+=1
                if count!=n:
                    raise ValueError('Planilha incompleta')
            finally:
                csv.field_size_limit(limit)
        return dict(covers=len(files),active_games=expected['Jogos'],tables=counts,exportedAt=doc['exportedAt'],rows=expected,images=counts['cp_images'],history=counts['cp_history'])


def record(status, receipt):
    with tempfile.NamedTemporaryFile(mode='w',dir=status.parent,delete=False) as out:
        json.dump(receipt,out,ensure_ascii=False)
        out.flush()
        os.fsync(out.fileno())
    os.replace(out.name,status)


GROUPS = TABLES | {'covers','active_games'}
# Mesma lista de caracteres aceita pelo auxiliar. Duplicatas criadas pelo Finder
# e cópias renomeadas à mão não entram na fila automática.
ZIP_NAME = re.compile(r'Universo Gryphon [0-9 -][0-9h -]*[.]zip')


def fingerprint(path):
    digest=hashlib.sha256()
    with path.open('rb') as source:
        for chunk in iter(lambda:source.read(1024*1024),b''):
            digest.update(chunk)
    return digest.hexdigest()


def separate(path):
    # Mover um homônimo para conferência sem sobrescrever nenhuma versão.
    folder=path.parent/'Conferir'
    folder.mkdir(mode=0o700,exist_ok=True)
    if folder.is_symlink():
        raise ValueError('Pasta indireta')
    dest=folder/path.name
    while True:
        try:
            os.link(path,dest)
            break
        except FileExistsError:
            dest=folder/(path.stem+' '+str(int.from_bytes(os.urandom(8),'big'))+'.zip')
    path.unlink()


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
    if last.get('confirming') and isinstance(last.get('baseline'),dict):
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
    body=dict(action='saved',exportedAt=receipt['exportedAt'],counts=counts,
              baseline=receipt['baseline'],reduced=receipt['reduced'],warning=bool(receipt['reduced']))
    if valid_stamp(receipt.get('confirmedAt')) and timestamp(receipt['confirmedAt'])<timestamp(receipt['exportedAt']):
        body['confirmedAt']=receipt['confirmedAt']
    if receipt.get('interrupted') and timestamp(receipt['interruptedAt'])<timestamp(receipt['exportedAt']):
        body.update(interrupted=receipt['interrupted'],interruptedAt=receipt['interruptedAt'],
                    interruptedLows=receipt.get('interruptedLows',{}))
    payload=json.dumps(body).encode()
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
    name=file.name
    for attempt in range(3):
        try:
            with file.open('rb') as source:
                subprocess.run([str(HELPER),'--copiar',name],stdin=source,check=True,timeout=120)
            return name
        except subprocess.CalledProcessError as err:
            # Código 5 indica destino divergente. O sufixo é estável nas
            # repetições, inclusive se a confirmação no servidor falhar.
            if err.returncode!=5 or attempt==2:
                raise
            suffix=int(fingerprint(file)[:16],16)
            name=f'{file.stem} {suffix}-{attempt+1}.zip'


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
    # fromisoformat aceita qualquer separador entre data e hora. O servidor
    # e o Mac usam T, segundos, fuso e frações de 3 ou 6 casas quando presentes.
    if not isinstance(value,str) or not re.fullmatch(
            r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}'
            r'(?:[.][0-9]{3}(?:[0-9]{3})?)?(?:Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])',value):
        raise ValueError('Data ISO com fuso horário inválida')
    return datetime.fromisoformat(value.replace('Z','+00:00'))


def valid_stamp(value, now=None):
    try:
        stamp=timestamp(value)
        # Recibos antigos já foram validados quando o arquivo chegou. Um
        # ajuste posterior no relógio não deve eliminar uma queda registrada.
        return now is None or stamp<=now+timedelta(minutes=1)
    except ValueError:
        return False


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
    if not valid_stamp(receipt['exportedAt'],now) or timestamp(receipt['exportedAt'])<cutoff:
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
    digest=hashlib.sha256(payload).hexdigest()
    if validate(dest)!=receipt or fingerprint(dest)!=digest:
        raise ValueError('Cópia local divergente')
    receipt['sha256']=digest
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
    # O Python antigo tolerava separadores que o servidor rejeita. Conservar
    # os grupos, sem inventar uma hora para um incidente sem data válida.
    if ('interruptedAt' in last or last.get('interrupted')) and not valid_stamp(last.get('interruptedAt')):
        last['reduced']=sorted((set(last.get('reduced',[]))|set(last.pop('interrupted',[]))) & GROUPS)
        last.pop('interruptedAt',None)
        last.pop('interruptedLows',None)
    confirmed=last.get('confirmedAt')
    if not waiting and 'confirmedAt' not in last:
        confirmed=last.get('exportedAt')
    try:
        recent=timestamp(confirmed or last.get('saved',''))>=cutoff
    except (ValueError,AttributeError):
        confirmed=None
        recent=False
    done=(recent and not force and not waiting and not last.get('interrupted')
          and last.get('ok') and TABLES.issubset(last.get('tables',{}))
          and (not staged or last.get('assisted') and not (LOCAL/'verificar').exists()))
    if done and not staged and not last.get('directPending'):
        return
    direct=set(last.get('directPending',[]))
    expected=None
    if waiting and ZIP_NAME.fullmatch(last.get('file','')):
        expected=(LOCAL/'Pendentes' if last.get('assisted') else TARGET)/last['file']
        if expected.parent==TARGET:
            direct.add(expected.name)
    files={TARGET/name for name in direct if ZIP_NAME.fullmatch(name)}
    if staged:
        files.update(folder.glob('Universo Gryphon *.zip'))
    elif not force:
        files.update(folder.glob('Universo Gryphon '+str(now.date())+'*.zip'))
    queue=[]
    pending=False
    for path in sorted(files):
        if not ZIP_NAME.fullmatch(path.name):
            continue
        try:
            if path.is_symlink() or not path.is_file():
                raise ValueError('Arquivo indireto')
            receipt=validate(path)
            receipt['sha256']=fingerprint(path)
            at=timestamp(receipt['exportedAt'])
            if at>now+timedelta(minutes=1):
                raise ValueError('Data futura')
            if path.parent==TARGET and path.name not in direct and at<cutoff:
                continue
            if path==expected and (receipt['exportedAt']!=last['exportedAt']
                    or not volumes(last).items()<=volumes(receipt).items()
                    or last.get('sha256',receipt['sha256'])!=receipt['sha256']):
                # Um homônimo válido não comprova a entrega do ZIP original.
                if path.parent!=TARGET:
                    separate(path)
                pending=True
                continue
            queue.append((at,path,receipt))
        except Exception:
            # Uma cópia ilegível fica separada e não bloqueia outra noite.
            pending=True
    if waiting and not any(path==expected for _,path,_ in queue):
        # O ZIP pode ter sumido após uma tentativa sem resposta. Preservar a
        # referência e distinguir perdas novas de avisos herdados do servidor.
        waiting=False
        pending=True
        direct.discard(last.get('file'))
        baseline=reference(last)
        # Antes da ug158 o recibo guardava só reduced, sem separar novos avisos.
        lost=set(last.get('newDrops',last.get('reduced',[]))) & GROUPS
        if lost and valid_stamp(last.get('exportedAt')):
            lows=last.setdefault('interruptedLows',{})
            for group,n in volumes(last).items():
                if group in lost:
                    lows[group]=min(lows.get(group,n),n)
            last.update(interrupted=sorted(set(last.get('interrupted',[]))|lost),
                        interruptedAt=max(last.get('interruptedAt',last['exportedAt']),last['exportedAt'],key=timestamp))
        last.update(confirming=False,confirmedAt=confirmed,baseline=baseline,
                    ok=False,error='CopiaIndisponivel',pendingOlder=True,directPending=sorted(direct))
        record(status,last)
    interrupted_at=timestamp(last['interruptedAt']) if last.get('interrupted') else None
    current=any(at>=cutoff and (not interrupted_at or at>interrupted_at) for at,path,item in queue)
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
                delivered=transfer(path)
                if isinstance(delivered,str) and delivered!=path.name:
                    item['deliveredFile']=delivered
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
                        and volumes(last)==volumes(item) and last.get('sha256',item['sha256'])==item['sha256']):
                    promote(path,last)
                    last['ok']=True
                    last.pop('error',None)
                else:
                    path.unlink()
            direct.discard(path.name)
            continue
        if delivery_blocked or blocked or waiting and path!=expected:
            pending=True
            continue
        if interrupted_at and at==interrupted_at:
            # Um segundo ZIP com o horário do extraviado não pode substituí-lo.
            pending=True
            if assisted:
                separate(path)
            continue
        baseline=reference(last)
        # O servidor é o único que pode encerrar um aviso já registrado.
        previous=set(last.get('reduced',[]))
        current_drops=set(reduced(baseline,item))
        drops=sorted(current_drops|previous)
        previous_counts=volumes(last)
        counts=volumes(item)
        # Um grupo já em alerta pode piorar antes de recebermos outra confirmação.
        changed={k for k in current_drops if k not in previous or
                 k not in previous_counts or counts[k]<previous_counts[k]}
        item['newDrops']=sorted(last.get('newDrops',previous) if waiting else changed)
        if last.get('interrupted'):
            item.update(interrupted=last['interrupted'],interruptedAt=last['interruptedAt'],
                        interruptedLows=last.get('interruptedLows',{}))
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
        last.pop('newDrops',None)
        if interrupted_at and at<interrupted_at:
            # Uma cópia anterior reapareceu. A referência da queda continua
            # valendo até uma confirmação posterior à interrupção.
            last['hold']=True
            last['reduced']=sorted(set(last['reduced'])|set(last['interrupted']))
            for group in last['interrupted']:
                if group in baseline:
                    last['baseline'][group]=baseline[group]
        else:
            last.pop('interrupted',None)
            last.pop('interruptedAt',None)
            last.pop('interruptedLows',None)
            interrupted_at=None
        record(status,last)
        if assisted:
            promote(path,last)
        if last['hold'] or last['reduced']:
            print('Atenção: confira a cópia anterior e o aviso no site.',file=sys.stderr)
    pending_changed=bool(last.get('pendingOlder'))!=pending
    last.update(pendingOlder=pending,directPending=sorted(direct))
    if blocked or waiting:
        raise ConfirmacaoPendente()
    if failure:
        raise failure
    if queue or pending_changed:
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
