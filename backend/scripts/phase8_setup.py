"""Generate private local infrastructure files; never prints secret values."""

import json
import os
import secrets

import bcrypt
import yaml

from backend.app.config import ROOT, Settings
from backend.app.jobs.storage import InputStore


def main():
    settings = Settings()
    folder = settings.job_input_dir.parent / "infra-secrets"
    if (
        not settings.supabase_secret_key.get_secret_value()
        or not settings.supabase_publishable_key.get_secret_value()
    ):
        raise RuntimeError(
            "Configure the existing modern Supabase keys locally before infrastructure setup."
        )
    InputStore(folder)  # same application-private Windows ACL / POSIX0700 boundary

    def private(name, value=None):
        path = folder / name
        if not path.exists():
            path.write_text(value or secrets.token_urlsafe(32), encoding="utf-8")
        # Parent0700/Windows ACL protects host access; single-file readonly mounts
        # must be readable by the containers' distinct non-root UIDs.
        if os.name != "nt":
            os.chmod(path, 0o444)
        return path.read_text(encoding="utf-8").strip()

    redis_password = private("redis_password")
    private("redis_cache_url", "redis://:" + redis_password + "@redis-cache:6379/0")
    private("redis_test_cache_url", "redis://:" + redis_password + "@redis-cache:6379/1")
    private("redis_broker_url", "redis://:" + redis_password + "@redis-broker:6379/0")
    private("supabase_secret_key", settings.supabase_secret_key.get_secret_value())
    private(
        "supabase_publishable_key", settings.supabase_publishable_key.get_secret_value()
    )
    private(
        "metrics_token",
        settings.metrics_token.get_secret_value() or secrets.token_urlsafe(32),
    )
    private("grafana_password")
    prometheus_password = private("prometheus_password")
    web = folder / "prometheus-web.yml"
    if not web.exists():
        web.write_text(
            yaml.safe_dump(
                {
                    "basic_auth_users": {
                        "deptrust": bcrypt.hashpw(
                            prometheus_password.encode(), bcrypt.gensalt()
                        ).decode()
                    }
                }
            ),
            encoding="utf-8",
        )
    datasource = folder / "grafana-datasource.yml"
    if not datasource.exists():
        data = yaml.safe_load(
            (
                ROOT / "infra/grafana/provisioning/datasources/deptrust.example.yml"
            ).read_text()
        )
        data["datasources"][0]["secureJsonData"]["basicAuthPassword"] = (
            prometheus_password
        )
        datasource.write_text(yaml.safe_dump(data), encoding="utf-8")
    for p in (web, datasource):
        if os.name != "nt":
            os.chmod(p, 0o444)
    compose_environment = ROOT / "infra/.env"
    ports = []
    if compose_environment.exists():
        for line in compose_environment.read_text(encoding="utf-8-sig").splitlines():
            name, _, value = line.partition("=")
            if (
                name in {"DEPTRUST_API_PORT", "DEPTRUST_FRONTEND_PORT"}
                and value.isdecimal()
                and 1024 <= int(value) <= 65535
            ):
                ports.append(name + "=" + value)
    compose_environment.write_text(
        "DEPTRUST_INFRA_SECRET_DIR="
        + folder.as_posix()
        + "\n"
        + "".join(line + "\n" for line in ports),
        encoding="utf-8",
    )
    print(
        json.dumps(
            {
                "configured": True,
                "private_secret_directory": str(folder),
                "compose_environment": "infra/.env",
                "passwords_printed": False,
            }
        )
    )


if __name__ == "__main__":
    main()
