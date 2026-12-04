"""Check the actual separately running native API/worker scrape targets."""

import json

import httpx
from prometheus_client.parser import text_string_to_metric_families

from backend.app.config import ROOT, Settings


def main():
    records = json.loads(
        (ROOT / ".runtime/processes.json").read_text(encoding="utf-8-sig")
    )
    if isinstance(records, dict):
        records = [records]
    backend = next(r for r in records if r["name"] == "backend")
    api_port = backend.get("api_port", 8000)
    worker_port = backend.get("worker_port", 9101)
    settings = Settings()
    token = settings.metrics_token.get_secret_value()
    summary = {}
    with httpx.Client(timeout=15, trust_env=False) as client:
        for service, port in [("api", api_port), ("worker", worker_port)]:
            url = f"http://127.0.0.1:{port}/metrics"
            assert client.get(url).status_code == 401
            response = client.get(url, headers={"Authorization": "Bearer " + token})
            response.raise_for_status()
            assert (
                token not in response.text
                and settings.supabase_secret_key.get_secret_value() not in response.text
            )
            families = list(text_string_to_metric_families(response.text))
            assert families and f'service="{service}"' in response.text
            if service == "worker":
                assert (
                    'deptrust_job_duration_seconds_count{service="worker"}'
                    in response.text
                )
                assert 'deptrust_model_available{service="worker"} 1.0' in response.text
            summary[service] = {
                "protected": True,
                "parsed_metric_families": len(families),
                "separate_process_service_label": True,
            }
        readiness = client.get(f"http://127.0.0.1:{api_port}/api/v1/ready")
        assert (
            readiness.status_code == 200
            and readiness.json()["database"]
            and readiness.json()["model"]
            and readiness.json()["worker"]
        )
    result = {
        "all_passed": True,
        "actual_native_processes": summary,
        "readiness": readiness.json(),
        "prometheus_grafana_container_execution": False,
    }
    (ROOT / "docs/test-results/phase8-monitoring-native.json").write_text(
        json.dumps(result, indent=2)
    )
    print(json.dumps({"all_passed": True, "separate_native_targets": 2}))


if __name__ == "__main__":
    main()
