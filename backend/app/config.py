import hashlib
import os
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="DEPTRUST_",
        env_file=ROOT / ".env",
        extra="ignore",
        hide_input_in_errors=True,
    )

    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    max_request_bytes: int = Field(1_048_576, ge=1024, le=4_194_304)
    max_manifest_bytes: int = Field(262_144, ge=256, le=1_048_576)
    max_dependencies: int = Field(100, ge=1, le=500)
    http_timeout_seconds: float = Field(5, gt=0, le=30)
    scan_timeout_seconds: float = Field(60, gt=0, le=120)
    max_concurrency: int = Field(8, ge=1, le=32)
    max_active_scans: int = Field(4, ge=1, le=16)
    scans_per_minute: int = Field(30, ge=1, le=300)
    request_body_timeout_seconds: float = Field(10, gt=0, le=60)
    max_retries: int = Field(1, ge=0, le=2)
    retry_base_seconds: float = Field(0.1, ge=0, le=2)
    max_retry_wait_seconds: float = Field(2, ge=0, le=5)
    max_upstream_bytes: int = Field(5_242_880, ge=256, le=10_485_760)
    max_scan_upstream_bytes: int = Field(33_554_432, ge=1024, le=104_857_600)
    cache_ttl_seconds: float = Field(21_600, ge=0, le=86_400)
    cache_max_entries: int = Field(128, ge=1, le=1024)
    cache_max_bytes: int = Field(33_554_432, ge=1024, le=134_217_728)
    report_ttl_seconds: float = Field(1800, ge=1, le=86_400)
    max_reports: int = Field(128, ge=1, le=1024)
    max_report_bytes: int = Field(33_554_432, ge=1024, le=134_217_728)
    max_active_requests: int = Field(16, ge=4, le=64)
    project_request_bytes: int = Field(8_388_608, ge=1_048_576, le=16_777_216)
    project_zip_bytes: int = Field(4_194_304, ge=1024, le=8_388_608)
    project_uncompressed_bytes: int = Field(8_388_608, ge=1024, le=33_554_432)
    project_file_bytes: int = Field(262144, ge=1024, le=1048576)
    project_max_files: int = Field(100, ge=1, le=200)
    project_archive_entries: int = Field(3000, ge=1, le=10000)
    project_directory_depth: int = Field(15, ge=1, le=40)
    project_max_components: int = Field(1200, ge=10, le=5000)
    project_memory_bytes: int = Field(268435456, ge=100663296, le=536870912)
    project_parse_seconds: float = Field(8, ge=1, le=20)
    project_active_scans: int = Field(2, ge=1, le=4)
    project_suggestion_checks: int = Field(12, ge=0, le=30)
    project_upgrade_checks: int = Field(6, ge=0, le=20)
    project_intelligence_seconds: float = Field(20, ge=1, le=40)
    worker_metrics_host: Literal["127.0.0.1", "0.0.0.0"] = "127.0.0.1"
    worker_metrics_port: int = Field(9101, ge=1024, le=65535)
    jobs_enabled: bool = False
    job_backend: Literal["native", "celery"] = "native"
    inline_job_worker: bool = False
    job_input_backend: Literal["local", "supabase_storage"] = "local"
    job_input_bucket: str = "deptrust-job-inputs"
    deployment_mode: Literal["local", "public"] = "local"
    job_input_dir: Path = Field(
        default_factory=lambda: (
            Path(os.getenv("LOCALAPPDATA", str(ROOT / ".runtime")))
            / "DepTrust-AI"
            / hashlib.sha256(str(ROOT).encode()).hexdigest()[:12]
            / "inputs"
        )
    )
    job_stop_file: Path = ROOT / ".runtime" / "stop-worker"
    job_timeout_seconds: int = Field(180, ge=30, le=300)
    job_poll_seconds: int = Field(10, ge=1, le=30)
    redis_cache_url: SecretStr = SecretStr("")
    redis_broker_url: SecretStr = SecretStr("")
    metrics_token: SecretStr = SecretStr("")
    trusted_proxy_networks: list[str] = []
    internal_hosts: list[str] = ["127.0.0.1", "localhost", "::1"]
    trusted_hosts: list[str] = ["127.0.0.1", "localhost", "::1", "backend", "worker"]
    rules_enabled: bool = True
    recent_release_days: int = Field(30, ge=1, le=365)
    recent_release_weight: int = Field(10, ge=0, le=100)
    single_release_weight: int = Field(5, ge=0, le=100)
    similar_name_weight: int = Field(15, ge=0, le=100)
    review_threshold: int = Field(20, ge=0, le=300)
    supabase_url: str = "https://kwkyzvpiuqieoyxiinxe.supabase.co"
    supabase_publishable_key: SecretStr = SecretStr("")
    supabase_secret_key: SecretStr = SecretStr("")
    supabase_timeout_seconds: float = Field(10, ge=1, le=30)
    jwks_cache_seconds: int = Field(300, ge=30, le=600)

    @model_validator(mode="before")
    @classmethod
    def mounted_secrets(cls, values):
        values = dict(values)
        for field in (
            "supabase_secret_key",
            "supabase_publishable_key",
            "metrics_token",
            "redis_cache_url",
            "redis_broker_url",
        ):
            path = os.getenv("DEPTRUST_" + field.upper() + "_FILE")
            if path:
                try:
                    raw = Path(path).read_bytes()
                    if len(raw) > 8192:
                        raise ValueError()
                    values[field] = raw.decode("utf-8").strip()
                except (OSError, ValueError):
                    raise ValueError(
                        "A configured secret file is unavailable or invalid"
                    ) from None
        return values

    @field_validator("supabase_url")
    @classmethod
    def intended_project_only(cls, value: str) -> str:
        if value.rstrip("/") != "https://kwkyzvpiuqieoyxiinxe.supabase.co":
            raise ValueError(
                "Only the intended DepTrust-AI Supabase project is supported"
            )
        return value.rstrip("/")

    @field_validator("supabase_publishable_key", "supabase_secret_key")
    @classmethod
    def modern_keys_only(cls, value: SecretStr, info) -> SecretStr:
        raw = value.get_secret_value()
        prefix = (
            "sb_publishable_"
            if info.field_name == "supabase_publishable_key"
            else "sb_secret_"
        )
        if raw and not raw.startswith(prefix):
            raise ValueError("Use the appropriate modern Supabase API key")
        return value

    @field_validator("cors_origins")
    @classmethod
    def explicit_origins(cls, origins: list[str]) -> list[str]:
        from urllib.parse import urlsplit

        for origin in origins:
            parsed = urlsplit(origin)
            try:
                port = parsed.port
            except ValueError as exc:
                raise ValueError("Origins must use valid ports") from exc
            hostname = (parsed.hostname or "").lower().rstrip(".")
            loopback = hostname in {"localhost", "127.0.0.1", "::1"}
            if (
                origin != origin.strip()
                or parsed.scheme not in {"http", "https"}
                or not hostname
                or (port is not None and not 1 <= port <= 65535)
                or (parsed.scheme == "http" and not loopback)
                or (parsed.scheme == "https" and ("*" in hostname or hostname.startswith(".")))
                or parsed.path
                or parsed.query
                or parsed.fragment
                or parsed.username
                or parsed.password
            ):
                raise ValueError("Origins must be explicit HTTPS domains or HTTP loopback origins")
        return origins

    @field_validator("trusted_hosts")
    @classmethod
    def explicit_trusted_hosts(cls, hosts: list[str]) -> list[str]:
        normalized = [host.lower().rstrip(".") for host in hosts]
        if not normalized or any(
            not host or "*" in host or "/" in host or (":" in host and host != "::1")
            for host in normalized
        ):
            raise ValueError("Trusted hosts must be explicit hostnames without ports or wildcards")
        return normalized

    @model_validator(mode="after")
    def valid_deployment_job_profile(self):
        if self.inline_job_worker and (
            not self.jobs_enabled
            or self.job_backend != "native"
            or self.job_input_backend != "supabase_storage"
        ):
            raise ValueError(
                "Inline jobs require enabled native jobs and Supabase Storage inputs"
            )
        if self.job_input_backend == "supabase_storage" and not self.supabase_secret_key.get_secret_value():
            raise ValueError("Supabase Storage jobs require a server-only Supabase secret key")
        if (
            not self.job_input_bucket
            or len(self.job_input_bucket) > 100
            or not all(c.isalnum() or c in "-_" for c in self.job_input_bucket)
        ):
            raise ValueError("Job input bucket name is invalid")
        return self
