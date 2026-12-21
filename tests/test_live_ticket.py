import threading
import unittest
from unittest.mock import patch, Mock
from scripts.config_manager import resolve_ticket_params
from scripts.live_ticket import validate, event_host, select, choose_tier, price_of, Handoff
from scripts.log_store import LogStore
from scripts.task_runner import TaskRunner


def settings():
    return {"accounts": {"local": {"platform": "damai", "target": {
        "event_url": "https://detail.damai.cn/item.htm?id=123",
        "tickets": 2, "budget": 1500,
        "priorities": {"session": [1, 2], "prices": [880, 680, 480]}}}}}


def item(label):
    el = Mock(text=label)
    el.find_elements.return_value = []
    el.get_attribute.return_value = ""
    return el


class LiveTests(unittest.TestCase):
    def test_hosts_and_dates(self):
        for url in ("http://detail.damai.cn/test", "https://detail.damai.cn.example.org/t",
                    "https://detail.damai.cn@localhost/t", "file:///etc", "https://detail.damai.cn/"):
            with self.assertRaises(ValueError):
                event_host(url)
        params = resolve_ticket_params(settings())
        params["strike_time"] = "2027-01-01T08:00"
        with patch("scripts.live_ticket.time.time", return_value=1798761599):
            self.assertEqual(validate(params), 1798761600)
        with patch("scripts.live_ticket.time.time", return_value=1798761800):
            with self.assertRaises(ValueError):
                validate(params)

    def test_budget_stock_and_ambiguity(self):
        p = resolve_ticket_params(settings())
        prices = [item(x) for x in ("¥880", "680元 已售罄", "看台 480元", "¥380")]
        self.assertEqual(choose_tier(prices, p)[0], 480)
        with self.assertRaises(Handoff):
            choose_tier(prices+[item("B区 ￥480")], p)
        with self.assertRaises(Handoff):
            choose_tier(prices[:2], p)
        for label in ["880", "380元起", "¥480.55", "¥680 / ¥880"]:
            self.assertIsNone(price_of(label))

    @patch("scripts.task_runner.run_live", return_value="未下单")
    def test_explicit_real_only(self, run):
        runner = TaskRunner(LogStore())
        self.assertEqual(runner.start_ticket(settings(), "false")["status"], "error")
        self.assertFalse(runner.start_ticket(settings(), False)["dry_run"])
        runner._current.thread.join(2)
        run.assert_called_once()
        self.assertEqual(run.call_args.args[0]["ticket_prices"], [880, 680, 480])
        self.assertEqual(runner.get_status()["message"], "未下单")

    def test_stop_and_challenge(self):
        p = resolve_ticket_params(settings())
        driver = Mock(current_url=p["event_url"])
        driver.find_elements.return_value = [item("实名提示")]
        stop = threading.Event()
        with self.assertRaises(Handoff):
            select(driver, p, stop, Mock())
        stop.set()
        with self.assertRaises(InterruptedError):
            select(driver, p, stop, Mock())
