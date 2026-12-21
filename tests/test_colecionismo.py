from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import unittest
import xml.etree.ElementTree as ET

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import colecionismo as c

class Collecting(unittest.TestCase):
    now=datetime.now(timezone.utc)
    def test_xm_preserves_first_seen(self):
        fragment='<a href="https://xm-studios.com/guest/shop/detail/test"><img src="https://xm-studios.com/upload/product/a.jpg" alt="Test" /></a>'
        seen={}
        def read(t):
            return c.makers('XM Studios',fragment*2,'https://xm-studios.com/',str,seen,t)
        first=read(self.now)
        self.assertEqual(len(first),1)
        self.assertTrue(first[0]['catalog'])
        self.assertEqual(read(self.now+timedelta(days=160)),first)
    def test_tsume_sept(self):
        raw='{"href":"/en/story","src":"/api/cms/image/4","className":"x_date","children":"17 Sept 2026","className":"x_title","children":"Production"}'
        rows=c.makers('Tsume Art',raw,'https://www.tsume-art.com/',str,{},self.now)
        self.assertTrue(rows[0]['date'].startswith('2026-09-17'))
    def test_prime(self):
        raw='<li class="jsCardFadeInNews"><h2><a href="/news/a.html">News</a></h2><p class="news-content-list-date">Dec 18, 2026</p>'
        rows=c.makers('Prime 1 Studio',raw,'https://www.prime1studio.com/news',str,{},self.now)
        self.assertEqual(rows[0]['url'],'https://www.prime1studio.com/news/a.html')
    def test_maker(self):
        for domain,expected in [('www.sideshow.com',True),('sideshow.com.example.org',False)]:
            item=ET.fromstring(f'<item><source url="https://{domain}"/></item>')
            self.assertEqual(c.from_maker('Sideshow',item),expected)
        self.assertFalse(c.relevant('Iron Studios','Trailer do filme de verão'))
        self.assertTrue(c.relevant('Sideshow','New collectible figure'))

    def test_paint_fallback(self):
        import portal, json
        from unittest.mock import patch
        name='Tale of Painters'
        record=dict(link='https://taleofpainters.com/test',title={'rendered':'Pintura'},date_gmt='2026-01-01T01:00:00',excerpt={'rendered':'Uma prévia sobre técnicas de pintura em resina.'})
        with patch.object(portal,'get',side_effect=['<html>',json.dumps([record])]),patch.object(portal,'alternates',set()):
            row=portal.feed(name)[0]
            self.assertEqual(row['topic'],'Customs e pintura')
            self.assertIn(name,portal.alternates)
            self.assertNotIn(name,portal.failures)
