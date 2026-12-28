import datetime as dt
import gzip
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

class DeepMind(unittest.TestCase):
    source = 'Google DeepMind'

    def setUp(self):
        when = portal.now.strftime('%a, %d %b %Y %H:%M:%S +0000')
        self.rss = f"""<rss><channel><item><title>Atualização do Gemini</title>
          <link>https://deepmind.google/blog/example/</link><pubDate>{when}</pubDate>
          </item></channel></rss>""".encode()
        self.addCleanup(portal.failures.clear)
        self.addCleanup(portal.alternates.clear)

    def test_compressed_without_header(self):
        with patch.object(portal.subprocess,'check_output',return_value=gzip.compress(self.rss)) as request:
            rows = portal.feed(self.source)
        self.assertEqual(rows[0]['title'],'Atualização do Gemini')
        self.assertTrue(rows[0]['official'])
        self.assertIn('--compressed',request.call_args.args[0])
        self.assertEqual(request.call_count,1)
        self.assertFalse(portal.failures or portal.alternates)

    def test_retry_official_feed(self):
        for bad in (b'\x00bad', b'<rss/>', gzip.compress(self.rss)[:-5], OSError('timeout')):
            with self.subTest(bad=type(bad)), patch.object(portal.subprocess,'check_output',side_effect=[bad,self.rss]) as request:
                self.assertEqual(len(portal.feed(self.source)),1)
                self.assertEqual([c.args[0][-1] for c in request.call_args_list],
                                 [portal.feeds[self.source],portal.DEEPMIND_RETRY])
                self.assertIn(self.source,portal.alternates)
                self.assertNotIn(self.source,portal.failures)

    def test_both_invalid(self):
        wrong=self.rss.replace(b'deepmind.google/',b'deepmind.google.example.org/')
        with patch.object(portal.subprocess,'check_output',side_effect=[b'bad',wrong]):
            self.assertEqual(portal.feed(self.source),[])
        self.assertIn(self.source,portal.failures)
        self.assertNotIn(self.source,portal.alternates)

    def test_inflated_size_limit(self):
        with patch.object(portal,'MAX_FEED_BYTES',128), patch.object(portal.subprocess,'check_output',return_value=gzip.compress(b'a'*129)):
            with self.assertRaises(ValueError):
                portal.get(portal.feeds[self.source])

class PCGamer(unittest.TestCase):
    def test_vazio_sinaliza_falha(self):
        with patch.object(portal,'failures',set()), patch.object(portal,'get',return_value='<rss><channel/></rss>'):
            self.assertEqual(portal.feed('PC Gamer'),[])
            self.assertIn('PC Gamer',portal.failures)

    def test_limite_exclusivo_do_rss(self):
        address=portal.feeds['PC Gamer']
        with patch.object(portal,'MAX_FEED_BYTES',5), patch.object(portal,'PC_GAMER_BYTES',8), \
             patch.object(portal.subprocess,'check_output',return_value=b'123456') as request:
            self.assertEqual(portal.get(address),'123456')
            args=request.call_args.args[0]
            self.assertEqual(args[args.index('--max-filesize')+1],'8')
            with self.assertRaises(ValueError):
                portal.get(address+'outro')
            request.return_value=gzip.compress(b'123456789')
            with self.assertRaises(ValueError):
                portal.get(address)

class ENWorld(unittest.TestCase):
    source='EN World'

    def setUp(self):
        when=portal.now.strftime('%a, %d %b %Y %H:%M:%S +0000')
        self.rss=f"""<rss><channel><link>https://www.enworld.org/</link>
          <item><title>RPG &amp; aventuras</title><pubDate>{when}</pubDate>
          <link>https://www.enworld.org/threads/example.42/</link>
          <description>Um livro novo com aventuras para a sua mesa de RPG.</description>
          </item></channel></rss>"""
        self.card=f"""<div class="porta-article-item ">
          <a class="porta-article-header" href="/threads/example.42/">
          <time datetime="{portal.now.strftime('%Y-%m-%dT%H:%M:%S+0000')}"></time></a>
          <big><b>RPG &amp; aventuras</b></big></div>"""
        self.addCleanup(portal.failures.clear)
        self.addCleanup(portal.alternates.clear)

    def test_editorial_feed(self):
        with patch.object(portal,'get',return_value=self.rss) as get:
            row,=portal.feed(self.source)
        get.assert_called_once_with('https://www.enworld.org/ewr-porta/index.rss')
        self.assertEqual((row['area'],row['topic']),('Mesa','RPG'))
        self.assertIn('aventuras',row['summary'])
        self.assertFalse(portal.failures or portal.alternates)

    def test_unavailable_or_wrong_channel(self):
        forum=self.rss.replace('enworld.org/</link>','enworld.org/forums/tabletop-general.2/</link>')
        for bad in (TimeoutError(),forum):
            page=self.card*2+self.card.replace('/threads/', 'https://example.org/threads/')
            with patch.object(portal,'get',side_effect=[bad,page]) as get:
                row,=portal.feed(self.source)
                self.assertEqual(get.call_args.args[0],portal.ENWORLD_HOME)
                self.assertEqual(row['title'],'RPG & aventuras')
                self.assertEqual(row['url'],'https://www.enworld.org/threads/example.42/')
                self.assertIn(self.source,portal.alternates)
                self.assertNotIn(self.source,portal.failures)

    def test_both_unavailable(self):
        with patch.object(portal,'get',side_effect=[TimeoutError(),'<html>indisponível</html>']):
            self.assertEqual(portal.feed(self.source),[])
        self.assertIn(self.source,portal.failures)
        self.assertNotIn(self.source,portal.alternates)

class Catalogs(unittest.TestCase):
    def test_plan(self):
        now = dt.datetime(2026,12,20,7,42,tzinfo=dt.timezone.utc)
        checks = {k: {'at': '2026-12-20T06:14:00+00:00'} for k in ['psn','xbox']}
        for minute, expected in [('12',['news','hourly']),('42',['news'])]:
            self.assertEqual(list(saude.plan(checks,now,'workflow_dispatch',minute)),expected)
            self.assertEqual(list(saude.plan(checks,now,'schedule','',minute+' * * * *')),expected)
        self.assertIn('psn',list(saude.plan(checks,now.replace(hour=12),'workflow_dispatch','42')))
        checks.update({k: {'at': now.isoformat()} for k in ['news','video','agenda']})
        self.assertEqual(list(saude.plan(checks,now,'schedule','','12 * * * *')),[])
        self.assertIn('xbox',list(saude.plan(checks,now,'workflow_dispatch','manual')))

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
