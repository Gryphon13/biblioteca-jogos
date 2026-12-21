"""Somente metadados de coleta pública. O workflow já transporta portal.json entre edições."""
import datetime as dt
import json
import os
import sys
from pathlib import Path


def record(key, count, *, failed=(), empty=(), ok=True, fallback=(), recovered=(), inactive=(), coverage=None):
    if not os.getenv('GITHUB_ACTIONS'):
        return
    path = Path('data/portal.json')
    data = json.loads(path.read_text())
    checks = data.setdefault('checks', {})
    last = checks.get(key, {})
    now = dt.datetime.now(dt.timezone.utc).isoformat()
    checks[key] = dict(at=now, success=now if ok else last.get('success'), ok=ok,
                       count=count, failed=sorted(failed), empty=sorted(empty))
    if coverage:
        checks[key]['coverage'] = coverage
    for field, names in [('fallback', fallback), ('recovered', recovered), ('inactive', inactive)]:
        if names:
            checks[key][field] = sorted(names)
    tmp = path.with_suffix('.checking')
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')
    tmp.replace(path)


def due(check, now, event):
    """Coleta a cada seis horas. Se falhar, tenta de novo após pelo menos uma hora."""
    if event == 'workflow_dispatch' or not check.get('at'):
        return True
    if event != 'schedule':
        return False
    if check.get('ok') is False:
        return now-dt.datetime.fromisoformat(check['at']) >= dt.timedelta(hours=1)
    start = now.replace(hour=now.hour // 6 * 6, minute=12, second=0, microsecond=0)
    if now < start:
        start -= dt.timedelta(hours=6)
    return dt.datetime.fromisoformat(check['at']) < start


if __name__ == '__main__':
    if sys.argv[1:] == ['plan']:
        checks = json.loads(Path('data/portal.json').read_text()).get('checks', {})
        now = dt.datetime.now(dt.timezone.utc)
        with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
            for key in ('psn', 'xbox'):
                if due(checks.get(key, {}), now, os.getenv('GITHUB_EVENT_NAME')):
                    print(key+'=yes', file=out)
    elif sys.argv[1:] in (['failed','psn'], ['failed','xbox']):
        record(sys.argv[2], 0, ok=False)
    else:
        raise SystemExit('Comando de catálogo inválido')
