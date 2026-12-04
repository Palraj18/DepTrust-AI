"""Protected separate worker scrape target; no incorrect cross-process registry merging."""

import secrets
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .metrics import scrape

_server = None


def start(settings):
    global _server
    if _server is not None:
        return
    token = settings.metrics_token.get_secret_value()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            supplied = self.headers.get("Authorization", "").removeprefix("Bearer ")
            if (
                self.path != "/metrics"
                or not token
                or not secrets.compare_digest(token, supplied)
            ):
                self.send_response(401)
                self.end_headers()
                return
            body = scrape()
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; version=0.0.4")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                # Scrapers and short health probes may close their socket early.
                pass

        def log_message(self, *args):
            pass

    _server = ThreadingHTTPServer(
        (settings.worker_metrics_host, settings.worker_metrics_port), Handler
    )
    _server.daemon_threads = True
    threading.Thread(
        target=_server.serve_forever, daemon=True, name="worker-metrics"
    ).start()
