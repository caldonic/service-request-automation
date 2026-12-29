"""Python 版總結要跟網頁版（js/calc.js）一字不差。執行：python -m unittest backend/test_daily_summary.py"""
import unittest
from datetime import datetime
from pathlib import Path

import importlib.util

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("daily_summary", HERE / "daily_summary.py")
ds = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ds)


class DailySummaryTest(unittest.TestCase):
    def test_same_as_javascript(self):
        rows = ds.load_requests(HERE / "sample_requests.csv")
        text = ds.daily_summary(rows, datetime.fromisoformat("2026-12-28T20:00:00+08:00"))
        expected = (HERE.parent / "tests" / "expected_summary.txt").read_text(encoding="utf-8").rstrip("\n")
        self.assertEqual(text, expected)

    def test_empty(self):
        text = ds.daily_summary([], datetime.fromisoformat("2026-12-28T20:00:00+08:00"))
        self.assertIn("今天沒有排工作", text)
        self.assertIn("NT$0–NT$0", text)

    def test_send_needs_token(self):
        import os
        os.environ.pop("LINE_CHANNEL_TOKEN", None)
        os.environ.pop("LINE_TO", None)
        self.assertEqual(ds.main(["--now", "2026-12-28T20:00:00+08:00", "--send"]), 2)


if __name__ == "__main__":
    unittest.main()
