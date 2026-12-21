import json
import threading
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from unittest.mock import patch

from web_server import DashboardHTTPRequestHandler


class WebTest(unittest.TestCase):
    def setUp(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), DashboardHTTPRequestHandler)
        self.host = "127.0.0.1:%d" % server.server_port
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)

    def start(self, body, origin=None):
        conn = HTTPConnection(self.host, timeout=4)
        self.addCleanup(conn.close)
        conn.request("POST", "/api/ticket/start", json.dumps(body),
                     {"Origin": origin or "http://" + self.host, "Content-Type": "application/json"})
        response = conn.getresponse()
        response.read()
        return response.status

    @patch("web_server.load_config", return_value={"accounts": {}})
    @patch("web_server.runner.start_ticket", return_value={"status": "started"})
    def test_live_requires_explicit_bool_and_local_origin(self, start, load):
        self.assertEqual(self.start({"dry_run": False}, "https://example.invalid"), 403)
        self.assertEqual(self.start({"dry_run": "false"}), 400)
        start.assert_not_called()
        self.assertEqual(self.start({}), 200)
        self.assertTrue(start.call_args.kwargs["dry_run"])
        self.assertEqual(self.start({"dry_run": False}), 200)
        self.assertFalse(start.call_args.kwargs["dry_run"])
