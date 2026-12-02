import unittest
from app.services.lipsync import build_viseme_timeline

class LipSyncTests(unittest.TestCase):
    def test_vowels_create_viseme_cues(self):
        cues=build_viseme_timeline("A menina viu o sol",3.0)
        self.assertTrue(cues)
        self.assertTrue(all(cue["viseme"] in {"A","E","I","O","U"} for cue in cues))
    def test_empty_text_returns_no_cues(self):
        self.assertEqual(build_viseme_timeline("",3.0),[])

if __name__=="__main__": unittest.main()
