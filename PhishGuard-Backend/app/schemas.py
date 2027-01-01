"""Kiểu dữ liệu công khai khớp lib/fields.ts của B."""

from datetime import datetime
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, AfterValidator, field_validator


def valid_id(s):
    if int(s) > 2**63 - 1:
        raise ValueError()
    return s


ID = Annotated[str, Field(pattern=r"^[0-9]{1,19}$"), AfterValidator(valid_id)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    @field_validator("*", mode="before")
    @classmethod
    def clean(cls, v, info):
        if isinstance(v, str):
            if "\x00" in v:
                raise ValueError()
            v.encode("utf8")
            if info.field_name != "password":
                return v.strip()
        return v


class Login(Input):
    email: str = Field(max_length=150, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=1, max_length=256)

    @field_validator("email")
    @classmethod
    def lower(cls, v):
        return v.lower()


class Register(Login):
    full_name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=256)


class Check(Input):
    original_url: str = Field(min_length=1, max_length=4096)


class Report(Input):
    check_id: ID
    reason: str = Field(min_length=1, max_length=2000)


class Review(Input):
    report_id: ID
    status: Literal["approved", "rejected"]


class Account(Input):
    user_id: ID
    is_active: bool


class Read(Input):
    alert_id: ID


class Impact(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    label: str = Field(min_length=1, max_length=100, pattern=r"^[^\x00]+$")
    value: float


class UsersRow(BaseModel):
    user_id: ID
    full_name: str
    email: str
    role: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ModelVersionsRow(BaseModel):
    model_id: ID
    model_name: str
    version: str
    algorithm: str
    accuracy: float | None
    precision_score: float | None
    recall_score: float | None
    f1_score: float | None
    roc_auc: float | None
    is_active: bool
    created_at: datetime


class UrlChecksRow(BaseModel):
    check_id: ID
    user_id: ID | None
    original_url: str
    normalized_url: str
    domain: str | None
    status: str
    checked_at: datetime


class UrlFeaturesRow(BaseModel):
    feature_id: ID
    check_id: ID
    url_length: int | None
    domain_length: int | None
    path_length: int | None
    query_length: int | None
    dot_count: int | None
    hyphen_count: int | None
    underscore_count: int | None
    at_symbol_count: int | None
    slash_count: int | None
    digit_count: int | None
    digit_ratio: float | None
    subdomain_count: int | None
    domain_hyphen_count: int | None
    has_ip: bool | None
    has_at_symbol: bool | None
    keyword_count: int | None
    suspicious_keyword_count: int | None
    has_suspicious_keyword: bool | None
    has_https: bool | None
    feature_values: dict[str, int | float | bool | str] | None
    created_at: datetime


class PredictionResultsRow(BaseModel):
    prediction_id: ID
    check_id: ID
    model_id: ID
    predicted_label: str
    phishing_probability: float
    risk_level: str
    threshold_used: float | None
    risk_threshold_low: float | None
    risk_threshold_high: float | None
    shap_explanation: list[Impact] | None
    predicted_at: datetime


class PhishingReportsRow(BaseModel):
    report_id: ID
    check_id: ID
    user_id: ID | None
    reason: str | None
    status: str
    reported_at: datetime
    reviewed_at: datetime | None


class AlertsRow(BaseModel):
    alert_id: ID
    check_id: ID
    user_id: ID | None
    alert_type: str
    message: str
    severity: str
    is_read: bool
    created_at: datetime


class Snapshot(BaseModel):
    current: ID | None
    users: list[UsersRow]
    model_versions: list[ModelVersionsRow]
    url_checks: list[UrlChecksRow]
    url_features: list[UrlFeaturesRow]
    prediction_results: list[PredictionResultsRow]
    phishing_reports: list[PhishingReportsRow]
    alerts: list[AlertsRow]


class Reply(BaseModel):
    data: Snapshot


class Checked(Reply):
    check_id: ID


class OnlineRequest(Input):
    check_id: ID
    google: bool = False
    vt: bool = False
    consent: bool
