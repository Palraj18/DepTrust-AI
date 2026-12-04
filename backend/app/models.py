from datetime import UTC, datetime
from enum import Enum
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator


def utcnow() -> datetime:
    return datetime.now(UTC)


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ErrorDetail(Model):
    code: str
    message: str
    fields: list[dict[str, Any]] | None = None


class ErrorResponse(Model):
    error: ErrorDetail


class Ecosystem(str, Enum):
    npm = "npm"
    pypi = "PyPI"


class Strategy(str, Enum):
    registry_only = "registry_only"
    registry_osv = "registry_osv"
    hybrid = "hybrid"


class Context(Model):
    source: str
    declared_name: str
    requested: str
    line: int | None = None
    extras: list[str] = Field(default_factory=list)
    marker: str | None = None


class Dependency(Model):
    ecosystem: Ecosystem
    name: str
    requested: str = ""
    exact_version: str | None = None
    reference_kind: Literal["exact", "range", "unversioned", "local", "unsupported", "invalid"]
    contexts: list[Context] = Field(default_factory=list)
    diagnostic: str | None = None


class ManualPackage(Model):
    ecosystem: Ecosystem
    name: str = Field(min_length=1, max_length=256)
    version: str | None = Field(default=None, max_length=256)


ScanName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80, pattern=r"^[^\x00-\x1f\x7f]+$")]


class ScanOptions(Model):
    scan_name: ScanName | None = None
    strategy: Strategy = Strategy.hybrid
    ai_generated_origin: bool = False


class ManualScanRequest(ScanOptions):
    packages: list[ManualPackage] = Field(min_length=1, max_length=500)


class ManifestScanRequest(ScanOptions):
    manifest_type: Literal["package.json", "requirements.txt"]
    content: str = Field(min_length=1, max_length=1_048_576)


class Evidence(Model):
    source: str
    source_url: str | None = None
    verified_at: datetime = Field(default_factory=utcnow)
    http_status: int | None = None
    response_sha256: str | None = None
    cached: bool = False
    cache_age_seconds: float = 0
    details: dict[str, Any] = Field(default_factory=dict)


class Finding(Model):
    finding_type: str
    severity: Literal["info", "low", "medium", "high", "critical"]
    explanation: str
    evidence: list[Evidence]
    confidence_limitations: str
    recommended_action: str
    rule_id: str


class RegistryResult(Model):
    state: Literal["exists", "not_found_public", "unknown", "unsupported", "invalid"]
    version_state: Literal["exists", "not_found", "unresolved", "unknown", "not_checked"]
    error: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    evidence: list[Evidence] = Field(default_factory=list)


class Advisory(Model):
    advisory_id: str
    aliases: list[str] = Field(default_factory=list)
    summary: str
    references: list[str] = Field(default_factory=list)
    affected: list[dict[str, Any]] = Field(default_factory=list)
    severity: list[dict[str, str]] = Field(default_factory=list)
    fixed_versions: list[str] = Field(default_factory=list)
    reported_malicious: bool = False
    malicious_evidence: str | None = None
    evidence: list[Evidence] = Field(default_factory=list)


class AdvisoryResult(Model):
    state: Literal["matched", "no_known_advisories", "unknown", "not_checked", "version_unresolved"]
    assessed_version: str | None = None
    scope: Literal["exact_version", "none"] = "none"
    advisories: list[Advisory] = Field(default_factory=list)
    evidence: list[Evidence] = Field(default_factory=list)
    error: str | None = None


class RiskScore(Model):
    value: int | None = None
    maximum: int
    review_threshold: int
    review_recommended: bool | None = None
    evidence_complete: bool
    contributions: dict[str, int | None]
    interpretation: str = "Metadata-only heuristic review index; excludes advisory verdicts. Not a probability or a safety verdict."
    rules_version: str = "metadata-rules-1"


class PackageResult(Model):
    dependency: Dependency
    registry: RegistryResult
    vulnerabilities: AdvisoryResult
    findings: list[Finding]
    risk_score: RiskScore
    ml: dict[str, Any] | None = None
    partial_failure: bool = False


class ScanSummary(Model):
    total_dependencies: int
    total_declarations: int
    registry: dict[str, int]
    versions: dict[str, int]
    vulnerable_dependencies: int
    reported_malicious_dependencies: int
    unique_advisories: int
    suspicious_findings: int
    uncertain_findings: int
    unsupported_dependencies: int
    partial_failures: int


class ScanReport(Model):
    schema_version: int = 1
    project: dict[str, Any] | None = None
    scan_name: ScanName | None = None
    scan_id: UUID = Field(default_factory=uuid4)
    scanned_at: datetime = Field(default_factory=utcnow)
    scanner_version: str = "0.2.0"
    strategy: Strategy
    ai_generated_origin: bool
    origin_limitations: str = "AI origin is caller-declared, not independently authenticated. Absence does not prove hallucination."
    source_type: str
    source_sha256: str
    summary: ScanSummary
    results: list[PackageResult]
    processing_duration_ms: float
    partial_failure: bool
    warnings: list[str]
    report_expires_at: datetime | None = None
    persistence: dict[str, Any] = Field(default_factory=lambda: {"status": "not_saved"})
    retrieved_from_history: bool = False
    limitations: list[str] = [
        "Direct public npm/PyPI dependencies only; no installation, execution or transitive resolution.",
        "No matching advisory or heuristic flag does not prove safety.",
        "Version ranges and missing versions are not resolved to an installed version.",
        "Rule-based assessment is not a trained AI/ML model.",
    ]


class ProfileUpdate(Model):
    display_name: str = Field(default="", max_length=100)
    preferences: dict[str, str] = Field(default_factory=dict)

    @field_validator("preferences")
    @classmethod
    def known_preferences(cls, value):
        cls.validate_preferences(value)
        return value

    @classmethod
    def validate_preferences(cls, preferences: dict[str, str]) -> None:
        permitted = {"theme": {"dark", "light", "system"}, "density": {"comfortable", "compact"},
                     "reduced_motion": {"system", "always"}}
        if any(k not in permitted or v not in permitted[k] for k, v in preferences.items()):
            raise ValueError("Invalid display preferences")
