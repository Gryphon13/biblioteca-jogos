"""Somente metadados de coleta pública. O workflow já transporta portal.json entre edições."""
import datetime as dt
import json
import os
from pathlib import Path


def record(key, count, *, failed=(), empty=(), ok=True):
    if not os.getenv('GITHUB_ACTIONS'):
        return
    path = Path('data/portal.json')
    data = json.loads(path.read_text())
    checks = data.setdefault('checks', {})
    last = checks.get(key, {})
    now = dt.datetime.now(dt.timezone.utc).isoformat()
    checks[key] = dict(at=now, success=now if ok else last.get('success'), ok=ok,
                       count=count, failed=sorted(failed), empty=sorted(empty))
    tmp = path.with_suffix('.checking')
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')
    tmp.replace(path)
