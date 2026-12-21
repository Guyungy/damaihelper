import io
import json
import unittest
from unittest.mock import patch
from tools.assistant import classify


class EvidenceTest(unittest.TestCase):
    @patch("tools.assistant.build_opener")
    def test_grounding(self, opener):
        result = {"sale": ["改为周六开票", "演出时间周日", "未出现的句子", 3],
                  "limit": ["限购两张"], "refund": ["可以退票"], "entry": "实名入场"}
        content = {"choices": [{"message": {"content": json.dumps(result)}}]}
        opener.return_value.open.return_value = io.BytesIO(json.dumps(content).encode())
        self.assertEqual(classify(["改为周六开票", "演出时间周日", "限购两张，实名入场"],
                                  "http://127.0.0.1:11434/v1", "mock"),
                         {"开票通知": [1], "限购": [3], "入场与实名": [3]})

    def test_plain_http_remote_denied(self):
        with self.assertRaises(ValueError):
            classify(["测试"], "http://example.invalid/v1", "mock")

    @patch("tools.assistant.complete")
    def test_model_can_only_nominate_existing_price(self, complete):
        from tools.assistant import recommend
        for price in [880, True, "480", -1, None]:
            complete.return_value = {"price": price}
            with self.assertRaises(ValueError):
                recommend("靠前", [680, 480], "http://127.0.0.1:11434/v1", "mock")
        complete.return_value = {"price": 680}
        self.assertEqual(recommend("靠前", [680, 480], "http://127.0.0.1:11434/v1", "mock"), 680)
