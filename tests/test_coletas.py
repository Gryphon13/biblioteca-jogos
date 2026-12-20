import datetime as dt
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import portal
import saude

class JBC(unittest.TestCase):
    def setUp(self):
        self.when = portal.now.strftime('%a, %d %b %Y %H:%M:%S +0000')
        self.rss = f"""<rss><channel><item><title>Notícia de mangá</title>
          <link>https://editorajbc.com.br/manga/</link><pubDate>{self.when}</pubDate>
          <source url="https://editorajbc.com.br">Editora JBC</source></item></channel></rss>"""
        self.search = self.rss.replace('https://editorajbc.com.br/manga/',
                                       'https://news.google.com/rss/articles/example')
        self.addCleanup(portal.failures.clear)
        self.addCleanup(portal.alternates.clear)

    def test_primary(self):
        with patch.object(portal,'get',return_value='    '+self.rss) as get:
            self.assertEqual(portal.feed('JBC')[0]['topic'],'Mangás')
        get.assert_called_once_with(portal.feeds['JBC'])
        self.assertFalse(portal.alternates)

    def test_fallback(self):
        with patch.object(portal,'get',side_effect=[OSError('403'),self.search]):
            self.assertEqual(portal.feed('JBC')[0]['source'],'JBC')
        self.assertIn('JBC',portal.alternates)
        self.assertFalse(portal.failures)

    def test_bad_source(self):
        with patch.object(portal,'get',side_effect=['<rss/>',self.search.replace('editorajbc.com.br','example.org')]):
            self.assertEqual(portal.feed('JBC'),[])
        self.assertIn('JBC',portal.failures)

class Catalogs(unittest.TestCase):
    def test_windows(self):
        now = dt.datetime(2026,12,20,6,11,tzinfo=dt.timezone.utc)
        check = {'at':'2026-12-20T04:00:00+00:00'}
        self.assertTrue(saude.due({},now,'push'))
        self.assertFalse(saude.due(check,now,'schedule'))
        self.assertTrue(saude.due(check,now.replace(minute=12),'schedule'))
        self.assertTrue(saude.due(check,now.replace(hour=8),'schedule'))
        self.assertTrue(saude.due(check,now,'workflow_dispatch'))
        self.assertFalse(saude.due(check,now.replace(hour=8),'push'))

    def test_failed_check_preserves_success(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(saude.os.environ,GITHUB_ACTIONS='true'):
            path = Path(tmp)/'portal.json'
            path.write_text('{"checks":{"psn":{"success":"previous"}}}')
            with patch.object(saude,'Path',return_value=path):
                saude.record('psn',0,ok=False)
            check = json.loads(path.read_text())['checks']['psn']
            self.assertFalse(check['ok'])
            self.assertEqual(check['success'],'previous')
