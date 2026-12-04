import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from adis.__main__ import analyze_transactions, profile

class EngineTests(unittest.TestCase):
    def setUp(self):
        self.sample = Path(__file__).resolve().parents[1] / "templates" / "sample_transactions.csv"

    def test_profile_counts(self):
        result = profile(self.sample)
        self.assertEqual(result["rows"], 6)
        self.assertEqual(result["columns"], 6)

    def test_financial_totals(self):
        result = analyze_transactions(self.sample)
        self.assertEqual(result["income_total"], "150000")
        self.assertEqual(result["expense_total"], "45000")
        self.assertEqual(result["net_cash_movement_proxy"], "105000")
        self.assertEqual(len(result["invalid_rows"]), 0)

if __name__ == "__main__":
    unittest.main()
