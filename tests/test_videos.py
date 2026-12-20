import datetime as dt
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import portal
from videos import collect, Unavailable

NOW = dt.datetime(2026, 12, 20, tzinfo=dt.timezone.utc)
CID = 'UC'+'a'*22
VIDEO = 'https://www.youtube.com/watch?v=abcdefghijk'
RSS = 'https://www.youtube.com/feeds/videos.xml?channel_id='+CID
ENTRY = f"""<entry><yt:channelId>{CID}</yt:channelId><yt:videoId>abcdefghijk</yt:videoId>
    <title>Novidades</title><published>2026-12-19T12:00:00Z</published></entry>"""
FEED = f"""<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015">
    <yt:channelId>{CID[2:]}</yt:channelId>{ENTRY}</feed>"""


class Videos(unittest.TestCase):
    def read(self, responses, prior=None, feeds=None):
        self.fetch = Mock(side_effect=responses)
        self.sleep = Mock()
        return collect(feeds or {'Canal':RSS}, prior or {}, NOW, portal.clean,
                       portal.video_excerpt, self.fetch, self.sleep)

    def test_retries_only_failed_feed(self):
        feeds = {'Canal':RSS,'Outro':RSS.replace(CID, 'UC'+'b'*22)}
        other = FEED.replace('a'*22, 'b'*22)
        rows, errors, recovered, inactive = self.read(
            [Unavailable('503'),other,FEED],{VIDEO:{'duration':'8:30'}},feeds)
        self.assertEqual([c.args[0] for c in self.fetch.call_args_list], [RSS,feeds['Outro'],RSS])
        self.assertEqual(recovered,['Canal'])
        self.assertFalse(errors or inactive)
        self.assertEqual(rows['Canal'][0]['duration'],'8:30')
        self.sleep.assert_any_call(8)

    def test_no_false_recovery(self):
        prior = {VIDEO:{'duration':'8:30'}}
        rows, errors, recovered, _ = self.read(
            [Unavailable('503'),'<html/>',FEED.replace(CID,'UC'+'x'*22)],prior)
        self.assertIn('Canal',errors)
        self.assertFalse(recovered or rows)
        self.assertEqual(prior[VIDEO]['duration'],'8:30')
        self.assertEqual(self.fetch.call_count,3)

    def test_inactive_and_empty(self):
        rows, errors, _, inactive = self.read([FEED.replace('2026-','2020-')])
        self.assertEqual(inactive,['Canal'])
        self.assertFalse(errors)
        rows, errors, _, inactive = self.read([FEED.replace(ENTRY,'')])
        self.assertEqual(rows,{'Canal':[]})
        self.assertFalse(inactive or errors)

    def test_duration_failure_does_not_drop_video(self):
        rows, errors, _, _ = self.read([FEED,Unavailable('503')])
        self.assertFalse(errors)
        self.assertEqual(rows['Canal'][0]['url'],VIDEO)

    def test_permanent_error(self):
        _, errors, _, _ = self.read([Unavailable('HTTP 404',False)])
        self.assertEqual(errors,{'Canal':'HTTP 404'})
        self.assertEqual(self.fetch.call_count,1)
