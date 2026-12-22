import unittest
from unittest.mock import patch

from referencias import coletar


@patch.object(coletar.time, 'sleep')
@patch.object(coletar, 'get')
class Referencias(unittest.TestCase):
    def test_exige_isbn_unico(self, get, sleep):
        doc = dict(key='/works/OL1W', isbn=['123456789X'], ratings_average=4, ratings_count=3)
        get.return_value = {'docs': [doc]}
        self.assertEqual(list(coletar.books(['123456789X', '0000000000'])),
                         [('123456789X', ('OL1W', 4, 3))])
        get.return_value = {'docs': [doc, dict(doc, key='/works/OL2W')]}
        self.assertEqual(list(coletar.books(['123456789X'])), [])

    def test_nao_confunde_albuns_homonimos(self, get, sleep):
        work = dict(creator='Banda', title='Ao vivo')
        group = {'artist-credit': [{'name':'Banda'}], 'title':'Ao Vivo', 'id':'a'}
        get.return_value = {'release-groups':[group, dict(group, id='b')]}
        self.assertIsNone(coletar.album(work))
        get.return_value = dict(group, rating={'value':4.5,'votes-count':3})
        self.assertEqual(coletar.album(work, ['a']), ('a', 4.5, 3))
        self.assertIsNone(coletar.album(dict(work, creator='Outro artista'), ['a']))
        self.assertIsNone(coletar.album(dict(work, title='Ao vivo II'), ['a']))
