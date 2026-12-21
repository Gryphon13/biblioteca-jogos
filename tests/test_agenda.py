import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import agenda_links as agenda

class Agenda(unittest.TestCase):
    def test_match(self):
        entry=dict(productId='9NQPJ4M6SMDF',title='Armatus',availableOn=['XboxSeriesX'],productKind='Game')
        page='{"productSummaries":'+json.dumps({'game':entry})+'}'
        self.assertTrue(agenda.xbox_link(page,'Armatus','XboxSeriesX').endswith('/9NQPJ4M6SMDF'))
        self.assertIsNone(agenda.xbox_link(page,'Armatus','XboxOne'))
        self.assertIsNone(agenda.xbox_link(page,'Armatus 2','XboxSeriesX'))
        with patch.object(agenda,'fetch',return_value='<title>Armatus para Nintendo Switch 2 - Site Oficial</title>'):
            self.assertTrue(agenda.nintendo_link('Armatus','Switch 2'))
            self.assertIsNone(agenda.nintendo_link('Armatus','Switch'))
    def test_timezone(self):
        release={'steam_release_date':1799366400,'coming_soon_display':'date_full'}
        for platform,day in [('PC, LIN','07'),('PC, PS5','08')]:
            game={'platform':platform,'date':'2027-01-08'}
            agenda.set_local_date(game,release)
            self.assertEqual(game['date'],'2027-01-'+day)
            self.assertEqual(game['steamBR'],'2027-01-07')
        game={'platform':'PC','date':'2028-01-08'}
        agenda.set_local_date(game,release)
        self.assertNotIn('steamBR',game)
    def test_playstation(self):
        row=dict(meta='{"name":"Armatus"}',path='/pt-br/concept/10017555',label='PS5\nArmatus')
        self.assertTrue(agenda.playstation_link([row],'Armatus','PS5').endswith('10017555'))
        self.assertIsNone(agenda.playstation_link([row],'Armatus','PS4'))
        self.assertIsNone(agenda.playstation_link([row],'Armatus Demo','PS5'))
