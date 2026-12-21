import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from email.utils import format_datetime

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import portal


class Magazine(unittest.TestCase):
    def test_alternative_only_accepts_original_publisher(self):
        xml = '<rss><channel>' + ''.join(
            f'<item><source url="https://{host}">Revista</source><title>Teste - Revista</title>'
            f'<pubDate>{format_datetime(portal.now)}</pubDate><link>https://news.google.com/rss/articles/{i}</link></item>'
            for i,host in enumerate(['avmag.com.br','avmag.com.br.example.org'])
        ) + '</channel></rss>'
        with patch.object(portal,'get',side_effect=[TimeoutError(), xml]), \
                patch.object(portal,'failures',set()),patch.object(portal,'alternates',set()):
            result=portal.feed(portal.AVMAG)
            self.assertEqual([row['title'] for row in result],['Teste'])
            self.assertIn(portal.AVMAG,portal.alternates)
            self.assertNotIn(portal.AVMAG,portal.failures)
