import unittest
from app.services.quality import evaluate_review, REQUIRED_CHECKS

class QualityGateTests(unittest.TestCase):
    def test_review_fails_without_all_checks_and_evidence(self):
        result=evaluate_review({},[], "Reviewer")
        self.assertFalse(result["passed"])
        self.assertGreater(len(result["missing"]),0)
    def test_review_passes_only_with_all_attestations_and_evidence(self):
        result=evaluate_review({key:True for key in REQUIRED_CHECKS},["https://example.org/license"],"Human reviewer")
        self.assertTrue(result["passed"])
        self.assertEqual(result["missing"],[])

if __name__=="__main__": unittest.main()
