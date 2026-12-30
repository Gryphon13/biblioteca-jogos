"""Escreve apenas páginas públicas de consulta. Executar a partir de main."""
from datetime import datetime, time, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import html
import json
import os
import re
import subprocess
import sys
from time import sleep, time as timestamp
from urllib.error import HTTPError, URLError
import urllib.request

BR = ZoneInfo("America/Sao_Paulo")
REPO = "Gryphon13/biblioteca-jogos"
SHORT = "Gryphon13/nogrifo"
BASE = "https://github.com/" + REPO
DAY = timedelta(days=1)


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def read_commits(repo, branch, end):
    until = end.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    url = f"https://api.github.com/repos/{repo}/commits?sha={branch}&per_page=1&until={until}"
    request = urllib.request.Request(url)
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        # A autorização temporária não acompanha redirecionamentos.
        request.add_unredirected_header("Authorization", "Bearer " + token)
    for attempt in range(2):
        wait = 10
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                return json.load(response)
        except HTTPError as error:
            headers = error.headers or {}
            limited = error.code == 429 or (error.code == 403 and (
                headers.get("X-RateLimit-Remaining") == "0" or
                "Retry-After" in headers or "rate limit" in str(error.reason).lower()))
            if attempt or not (limited or 500 <= error.code < 600):
                raise
            if headers.get("Retry-After", "").isdigit():
                wait = max(1, int(headers["Retry-After"]))
            elif limited and headers.get("X-RateLimit-Reset", "").isdigit():
                wait = max(1, int(headers["X-RateLimit-Reset"]) - int(timestamp()) + 1)
            elif limited:
                wait = 60
            if wait > 180:  # Não ultrapassar o prazo da tarefa nem antecipar o limite.
                raise
        except (URLError, TimeoutError, ConnectionError):
            if attempt:
                raise
        print(f"Consulta temporariamente indisponível. Nova tentativa em {wait} s.", flush=True)
        sleep(wait)


def snapshot(repo, branch, end):
    rows = read_commits(repo, branch, end)
    if not rows:
        return "Sem registro anterior"
    sha = rows[0]["sha"]
    if not re.fullmatch("[a-f0-9]{40}", sha):
        raise ValueError("Referência do GitHub inválida")
    return f"[{sha[:7]}](https://github.com/{repo}/tree/{sha})"


def render(day, recorded=None):
    start = datetime.combine(day, time.min, BR)
    end = start + DAY - timedelta(seconds=1)
    def latest(before):
        return git("rev-list", "--first-parent", "-1", "--before="+before.isoformat(), "HEAD")
    sha, previous = latest(end), recorded or latest(start-timedelta(seconds=1))
    if not sha:
        raise ValueError("Histórico local incompleto")
    changes = git("log", "--first-parent", "--reverse", "--format=%H %s",
                  previous+".."+sha if previous else sha)
    lines = [f"# Universo Gryphon · {day:%d/%m/%Y}", "",
             "Fechamento do dia pelo horário de Brasília.", "",
             f"[Abrir o site no GitHub]({BASE}/tree/{sha}) · [Baixar o código]({BASE}/archive/{sha}.zip) · [Manual atual]({BASE}/blob/main/docs/MANUAL.md)", "",
             "## O que mudou", ""]
    for name, label in (("MANUAL", "Manual naquele dia"), ("DECISOES", "Decisões naquele dia")):
        path = f"docs/{name}.md"
        if git("ls-tree", "--name-only", sha, "--", path):
            lines[4] += f" · [{label}]({BASE}/blob/{sha}/{path})"
    for line in changes.splitlines():
        commit, _, title = line.partition(" ")
        # Não abre discussões, comentários, conteúdo privado ou diffs.
        title = html.escape(title).replace("[", "［").replace("]", "］").replace("@", "＠")
        lines.append(f"- {title} [ver alteração]({BASE}/commit/{commit})")
    if not changes:
        lines.append("O código do site permaneceu igual ao do dia anterior.")
    if previous and sha != previous:
        lines.extend(["",f"[Comparar com a véspera]({BASE}/compare/{previous}...{sha})"])
    lines.extend(["","## Referências para recuperação","",
                  "| Parte | Última versão registrada até o fim do dia |","|---|---|",
                  f"| Site | [{sha[:7]}]({BASE}/tree/{sha}) |",
                  f"| Dados das coletas | {snapshot(REPO,'edicoes',end)} |",
                  f"| Domínio curto | {snapshot(SHORT,'main',end)} |","",
                  "Estas referências identificam arquivos do GitHub. Confira o resultado da publicação no Pages e as coletas na Curadoria. O registro não inclui o banco de dados, arquivos privados nem o estado das contas externas.", ""])
    return "\n".join(lines)


def close(folder, today):
    folder.mkdir(exist_ok=True)
    files = sorted(folder.glob("????-??-??.md"))
    # Completar também lacunas internas, preservando cada página já publicada.
    day = datetime.strptime(files[0].stem,"%Y-%m-%d").date() if files else today-DAY
    present = {f.stem for f in files}
    # Recupera até uma semana perdida por execução, sem reescrever dias fechados.
    for _ in range(7):
        while day < today and day.isoformat() in present:
            day += DAY
        if day >= today:
            break
        dest = folder / (day.isoformat()+".md")
        with dest.open("x",encoding="utf-8") as f:
            try:
                prior = folder / ((day-DAY).isoformat()+".md")
                if prior.exists():
                    match = re.search(re.escape(BASE)+r"/tree/([0-9a-f]{40})\)",prior.read_text(encoding="utf-8"))
                    if not match:
                        raise ValueError("Não foi possível localizar a revisão do fechamento anterior")
                    f.write(render(day,match.group(1)))
                else:
                    f.write(render(day))
            except Exception:
                dest.unlink()
                raise
        files.append(dest)
        day += DAY
    lines = ["# Histórico diário do Universo Gryphon","",
             f"[Manual do site]({BASE}/blob/main/docs/MANUAL.md) · [Decisões]({BASE}/blob/main/docs/DECISOES.md) · [Histórico técnico]({BASE}/commits/main/)","",
             "Escolha uma data para consultar as mudanças e recuperar o código. As datas seguem o horário de Brasília.",""]
    for f in sorted(files, reverse=True):
        d = datetime.strptime(f.stem,"%Y-%m-%d")
        lines.append(f"- [{d:%d/%m/%Y}]({f.name})")
    (folder/"README.md").write_text("\n".join(lines)+"\n",encoding="utf-8")


if __name__ == "__main__":
    close(Path(sys.argv[1]), datetime.now(BR).date())
