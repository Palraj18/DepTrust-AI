"""Small container probes; API liveness and protected worker metrics availability."""

import sys
import urllib.request

from backend.app.config import Settings

settings = Settings()
if sys.argv[-1] == "worker":
    request = urllib.request.Request(
        "http://127.0.0.1:" + str(settings.worker_metrics_port) + "/metrics",
        headers={
            "Authorization": "Bearer " + settings.metrics_token.get_secret_value()
        },
    )
else:
    request = urllib.request.Request("http://127.0.0.1:8000/api/v1/live")
with urllib.request.urlopen(request, timeout=3) as response:
    if response.status != 200:
        raise SystemExit(1)
