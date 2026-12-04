"""Local reviewed activation/rollback; never accepts paths or trains through the API."""

import json
from functools import lru_cache
from pathlib import Path

from backend.app.config import ROOT

REGISTRY = Path(__file__).with_name("active_model.json")


@lru_cache(maxsize=1)
def get_active_model():
    from .runtime import get_model

    try:
        active = json.loads(REGISTRY.read_text(encoding="utf-8"))["active"]
    except (OSError, ValueError, KeyError):
        active = "synthetic-naming-v1"
    if active == "synthetic-naming-v2":
        from .advanced_runtime import AdvancedNamingModel

        candidate = AdvancedNamingModel()
        if candidate.available:
            return candidate
        fallback = get_model()
        fallback.fallback_reason = getattr(candidate, "error", "candidate_unavailable")
        return fallback
    model = get_model()
    model.fallback_reason = None
    return model


def activate(version, regression_passed=False):
    if version not in {"synthetic-naming-v1", "synthetic-naming-v2"}:
        raise ValueError("Unknown trusted version")
    if version == "synthetic-naming-v2":
        from .advanced_runtime import AdvancedNamingModel

        decision = json.loads(
            (ROOT / "research/phase6_1/promotion.json").read_text(encoding="utf-8")
        )
        if (
            not decision["research_eligible"]
            or not regression_passed
            or not AdvancedNamingModel().available
        ):
            raise ValueError("Candidate promotion gates not satisfied")
    REGISTRY.write_text(
        json.dumps(
            {
                "active": version,
                "fallback": "synthetic-naming-v1",
                "restart_required": True,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    get_active_model.cache_clear()


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--activate",
        choices=["synthetic-naming-v1", "synthetic-naming-v2"],
        required=True,
    )
    parser.add_argument("--regression-passed", action="store_true")
    args = parser.parse_args()
    activate(args.activate, args.regression_passed)
    print("Trusted local model selection saved; restart the API.")


@lru_cache(maxsize=1)
def get_candidate_model():
    from .advanced_runtime import AdvancedNamingModel

    return AdvancedNamingModel()
