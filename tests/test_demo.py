import unittest
from unittest.mock import patch
from scripts.log_store import LogStore
from scripts.task_runner import TaskRunner


class DemoTest(unittest.TestCase):
    def test_invalid_real_config(self):
        runner = TaskRunner(LogStore())
        self.assertEqual(runner.start_ticket({}, dry_run=False)['code'], 'invalid_ticket')
        self.assertFalse(runner.is_busy())

    def test_no_real_order_or_account_data(self):
        runner = TaskRunner(LogStore())
        config = {'accounts': {'fake': {'credentials': {'mobile': 'do-not-display'},
                  'target': {'event_url': 'https://example.invalid/', 'tickets': 3}}}}
        with patch.object(runner, '_sleep', return_value=False):
            self.assertTrue(runner.start_ticket(config)['dry_run'])
            runner._current.thread.join(2)
        state = runner.get_status()
        self.assertEqual(state['status'], 'completed')
        self.assertIn('未生成订单', state['message'])
        self.assertIn('计划人数 3', str(state['logs']))
        self.assertNotIn('do-not-display', str(state['logs']))
        self.assertNotIn('抢票成功', str(state['logs']))
