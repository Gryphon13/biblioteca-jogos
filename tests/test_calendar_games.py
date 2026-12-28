import datetime as dt
import json
import os
import runpy
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch


SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'calendar_games.py'


class AgendaIncompleta(unittest.TestCase):
    def collect(self, before, after, rejected, bundled=None):
        day = dt.date.today()
        rows = ''.join(f'<tr><td>{day:%B %d}</td><td>Jogo {i}</td><td>PC</td></tr>'
                       for i in range(after))
        page = f'<table>Release date{rows}</table>'
        previous = [dict(title=f'Jogo {i}', platform='PC', image='teste', heroImage='teste')
                    for i in range(before)]
        record = Mock()
        modules = {
            'portal': SimpleNamespace(get=lambda url: page if url.endswith(str(day.year)) else '',
                                      clean=str.strip),
            'sinopses': SimpleNamespace(context=lambda cells: {}, describe=Mock(), steam_info=Mock()),
            'agenda_links': SimpleNamespace(steam_dates=Mock(), enrich_links=Mock()),
            'saude': SimpleNamespace(record=record),
        }

        def local_git(cmd):
            self.assertEqual(cmd, ['git', 'show', 'HEAD:data/releases.json'])
            return json.dumps(bundled).encode()

        with tempfile.TemporaryDirectory() as folder, patch.dict(sys.modules, modules), \
                patch.dict(os.environ, GITHUB_ACTIONS='true' if bundled is not None else ''), \
                patch('subprocess.check_output', side_effect=local_git):
            cwd = os.getcwd()
            os.chdir(folder)
            try:
                target = Path('data/releases.json')
                target.parent.mkdir()
                original = json.dumps(previous)
                target.write_text(original)
                if rejected:
                    with self.assertRaisesRegex(RuntimeError, 'Coleta incompleta'):
                        runpy.run_path(str(SCRIPT))
                    self.assertEqual(target.read_text(), original)
                    record.assert_not_called()
                    modules['sinopses'].describe.assert_not_called()
                else:
                    runpy.run_path(str(SCRIPT))
                    self.assertEqual(len(json.loads(target.read_text())), after)
                    record.assert_called_once_with('agenda', after)
            finally:
                os.chdir(cwd)

    def test_queda(self):
        for before, after in [(6, 0), (6, 2), (5, 2)]:
            with self.subTest(before=before, after=after):
                self.collect(before, after, True)

    def test_limite_e_cache_da_automacao(self):
        self.collect(6, 3, False)
        cache = [dict(title='Em cache', platform='PC')] * 8
        self.collect(6, 3, False, cache)
        self.collect(0, 3, True, cache)
