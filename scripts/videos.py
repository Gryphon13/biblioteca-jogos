"""Coleta os feeds públicos do YouTube em rodadas, sem repetir canais saudáveis."""
import datetime as dt
import re
import subprocess
import time
import xml.etree.ElementTree as ET


class Unavailable(Exception):
    def __init__(self, reason, retry=True):
        super().__init__(reason)
        self.retry = retry


def download(address):
    # Uma única tentativa por rodada. Se falhar, primeiro damos vez aos outros canais.
    response = subprocess.run([
        'curl', '-sSL', '--proto', '=https', '--max-filesize', '5000000',
        '--max-time', '10', '--write-out', '\\n%{http_code}', address,
    ], capture_output=True)
    if response.returncode:
        raise Unavailable('curl '+str(response.returncode))
    body, _, status = response.stdout.rpartition(b'\n')
    if status != b'200':
        raise Unavailable('HTTP '+status.decode('ascii', 'replace'),
                          status in (b'408', b'429') or status.startswith(b'5'))
    return body.decode('utf-8', 'replace')


def parse_feed(raw, channel, now, clean, excerpt):
    feed = ET.fromstring(raw.lstrip(' \ufeff\r\n\t'))
    # O canal no cabeçalho pode vir sem o prefixo UC. Os itens têm o ID inteiro.
    if feed.tag.split('}')[-1] != 'feed' or feed.findtext('{*}channelId') not in (channel, channel[2:]):
        raise Unavailable('resposta inesperada ou canal incorreto')
    entries = feed.findall('{*}entry')
    rows = {}
    for item in entries:
        vid = item.findtext('{*}videoId') or ''
        title = clean(item.findtext('{*}title'))
        if not re.fullmatch(r'[\w-]{11}', vid, re.ASCII) or not title:
            continue
        if item.findtext('{*}channelId') != channel:
            continue
        stamp = item.findtext('{*}published') or item.findtext('{*}updated') or ''
        try:
            date = dt.datetime.fromisoformat(stamp.replace('Z', '+00:00'))
        except ValueError:
            continue
        if not date.tzinfo or date > now + dt.timedelta(minutes=15):
            continue
        links=[tag.get('href','') for tag in item.findall('{*}link')]
        short=any('/shorts/' in href for href in links) or bool(re.search(r'#shorts?\b',title,re.I))
        live=any('/live/' in href for href in links) or bool(re.search(r'\b(live|livestream|ao vivo|streamed)\b|🔴',title,re.I))
        rows[vid] = dict(short=short,live=live,title=title, url='https://www.youtube.com/watch?v='+vid,
                         image='https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg',
                         date=date.astimezone(dt.timezone.utc).isoformat(), video=True,
                         duration='', summary=excerpt(item.findtext('{*}group/{*}description'), title))
    if entries and not rows:
        raise Unavailable('nenhuma entrada válida')
    return list(rows.values())


def collect(feeds, prior, now, clean, excerpt, fetch=download, sleep=time.sleep):
    # Reserva tempo para a agenda e os catálogos, mesmo se o YouTube ficar fora do ar.
    deadline = time.monotonic() + 210
    pending = list(feeds)
    results, errors, recovered = {}, {}, []
    for attempt, delay in enumerate((0, 8, 20)):
        if not pending or time.monotonic()+delay >= deadline:
            break
        if delay:
            sleep(delay)
        retry = []
        for source in pending:
            if time.monotonic() >= deadline:
                errors.setdefault(source, 'tempo de coleta esgotado')
                continue
            channel = feeds[source].split('=')[-1]
            try:
                rows = parse_feed(fetch(feeds[source]), channel, now, clean, excerpt)
            except (Unavailable, ET.ParseError, OSError) as exc:
                errors[source] = str(exc)[:90]
                if getattr(exc, 'retry', True):
                    retry.append(source)
                print('YouTube', source, attempt+1, errors[source], flush=True)
            else:
                results[source] = rows
                if errors.pop(source, None):
                    recovered.append(source)
                print('YouTube', source, attempt+1, len(rows), 'vídeos', flush=True)
            sleep(.45)
        pending = retry

    # Duração é opcional. Uma falha da página de vídeos não invalida o feed.
    cutoff = (now-dt.timedelta(days=120)).isoformat()
    inactive = []
    for source, rows in results.items():
        recent = [r for r in rows if r['date'] >= cutoff]
        if rows and not recent:
            inactive.append(source)
        for row in recent:
            row['duration'] = prior.get(row['url'], {}).get('duration', '')
        if time.monotonic() >= deadline or not any(r['url'] not in prior for r in recent):
            continue
        channel = feeds[source].split('=')[-1]
        try:
            page = fetch('https://www.youtube.com/channel/'+channel+'/videos')
        except (Unavailable, OSError):
            pass
        else:
            durations = {vid: length for length, vid in re.findall(
                r'thumbnailBadgeViewModel":\{"text":"([0-9:]+)"[^}]{0,220}?"animationActivationTargetId":"([\w-]{11})"', page)}
            for row in recent:
                row['duration'] = durations.get(row['url'].split('=')[-1], row['duration'])
        sleep(.45)
    return results, errors, recovered, inactive
