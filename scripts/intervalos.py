"""Após git fetch origin edicoes, medir 24 h reais de notícias e vídeos."""
import datetime as dt
import json
import subprocess
import sys

now = dt.datetime.now(dt.timezone.utc)
start = now - dt.timedelta(hours=24)
commits = subprocess.check_output(['git','log','--since=3 days ago','--format=%H',
                                   'origin/edicoes','--','data/portal.json'],text=True).split()
times = {'news':set(), 'video':set()}
for commit in commits:
    checks = json.loads(subprocess.check_output(['git','show',commit+':data/portal.json'])).get('checks',{})
    for key in times:
        at = checks.get(key,{}).get('success')
        if at:
            times[key].add(dt.datetime.fromisoformat(at))
ok = True
for key, stamps in times.items():
    before = [t for t in stamps if t<=start]
    if not before:
        print(key,'histórico insuficiente')
        ok = False
        continue
    series = [max(before),*sorted(t for t in stamps if start<t<=now),now]
    gap = max(b-a for a,b in zip(series,series[1:]))
    print(key,len(series)-2,'coletas em 24 h. Maior intervalo',gap)
    ok &= gap<=dt.timedelta(hours=1)
sys.exit(0 if ok else 1)
