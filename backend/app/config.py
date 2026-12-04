from pathlib import Path

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="DEPTRUST_", env_file=ROOT / ".env", extra="ignore", hide_input_in_errors=True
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

    @field_validator("supabase_url")
    @classmethod
    def intended_project_only(cls, value: str) -> str:
        if value.rstrip("/") != "https://kwkyzvpiuqieoyxiinxe.supabase.co":
            raise ValueError("Only the intended DepTrust-AI Supabase project is supported")
        return value.rstrip("/")

    @field_validator("supabase_publishable_key", "supabase_secret_key")
    @classmethod
    def modern_keys_only(cls, value: SecretStr, info) -> SecretStr:
        raw = value.get_secret_value()
        prefix = "sb_publishable_" if info.field_name == "supabase_publishable_key" else "sb_secret_"
        if raw and not raw.startswith(prefix):
            raise ValueError("Use the appropriate modern Supabase API key")
        return value

    @field_validator("cors_origins")
    @classmethod
    def explicit_origins(cls, origins: list[str]) -> list[str]:
        from urllib.parse import urlsplit

        for origin in origins:
            parsed = urlsplit(origin)
            if (
                parsed.scheme not in {"http", "https"}
                or parsed.hostname not in {"localhost", "127.0.0.1", "::1"}
                or parsed.path or parsed.query or parsed.fragment or parsed.username
            ):
                raise ValueError("Phase 2 permits explicit loopback frontend origins only")
        return origins
