import httpx
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal
from app.schemas import Impact
from app.config import cfg
from app.services.features import VERSION


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    algorithm: Literal["rules", "XGBoost"]
    version: str = Field(pattern=r"^[A-Za-z0-9_.-]{1,50}$")
    feature_version: Literal["lex-v1"]
    positive_class: Literal["phishing"]
    score: float = Field(ge=0, le=1)
    shap: list[Impact] | None


def classify(score):
    risk = (
        "safe" if score < cfg.low else "suspicious" if score < cfg.high else "dangerous"
    )
    return ("phishing" if score >= cfg.binary else "legitimate"), risk


def rules(f):
    points = (
        35 * f["has_ip"]
        + 15 * (not f["has_https"])
        + 15 * (f["subdomain_count"] >= 2)
        + 10 * (f["domain_hyphen_count"] >= 2)
        + 10 * (f["url_length"] >= 100)
        + 15 * f["has_at_symbol"]
        + 15 * min(3, f["suspicious_keyword_count"])
    )
    return Decision(
        algorithm="rules",
        version="rules-v1",
        feature_version=VERSION,
        positive_class="phishing",
        score=min(100, points) / 100,
        shap=None,
    )


def predict(url, f, transport=None):
    if cfg.prediction_mode == "rules":
        return rules(f)
    with httpx.Client(
        timeout=4, trust_env=False, follow_redirects=False, transport=transport
    ) as client:
        result = client.post(
            cfg.ai_url, json={"url": url, "feature_version": VERSION, "features": f}
        )
        if result.status_code != 200:
            raise ValueError()
        output = Decision.model_validate_json(result.content)
        if output.algorithm != "XGBoost":
            raise ValueError()
        return output
