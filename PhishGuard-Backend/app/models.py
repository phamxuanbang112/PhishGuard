"""Ánh xạ SQLAlchemy Core. Ràng buộc, chỉ mục và mặc định do migrations quản lý."""

from sqlalchemy import (
    MetaData,
    Table,
    Column,
    BigInteger,
    Numeric,
    Text,
    String,
    Boolean,
    DateTime,
    Integer,
    ForeignKey,
    Identity,
)
from sqlalchemy.dialects.postgresql import JSONB

metadata = MetaData()
sessions = Table(
    "sessions",
    metadata,
    Column("token_hash", String(64), primary_key=True),
    Column("user_id", BigInteger, ForeignKey("users.user_id")),
    Column("expires_at", DateTime(timezone=True), nullable=False),
)

users = Table(
    "users",
    metadata,
    Column(
        "user_id", BigInteger, Identity(always=True), primary_key=True, nullable=False
    ),
    Column("full_name", String(100), nullable=False),
    Column("email", String(150), nullable=False),
    Column("role", String(20), nullable=False),
    Column("is_active", Boolean, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    Column("password_hash", Text, nullable=False),
)
model_versions = Table(
    "model_versions",
    metadata,
    Column(
        "model_id", BigInteger, Identity(always=True), primary_key=True, nullable=False
    ),
    Column("model_name", String(100), nullable=False),
    Column("version", String(50), nullable=False),
    Column("algorithm", String(50), nullable=False),
    Column("accuracy", Numeric(7, 6), nullable=True),
    Column("precision_score", Numeric(7, 6), nullable=True),
    Column("recall_score", Numeric(7, 6), nullable=True),
    Column("f1_score", Numeric(7, 6), nullable=True),
    Column("roc_auc", Numeric(7, 6), nullable=True),
    Column("is_active", Boolean, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("model_path", Text),
)
url_checks = Table(
    "url_checks",
    metadata,
    Column(
        "check_id", BigInteger, Identity(always=True), primary_key=True, nullable=False
    ),
    Column("user_id", BigInteger, ForeignKey("users.user_id"), nullable=True),
    Column("original_url", Text, nullable=False),
    Column("normalized_url", Text, nullable=False),
    Column("domain", String(255), nullable=True),
    Column("status", String(20), nullable=False),
    Column("checked_at", DateTime(timezone=True), nullable=False),
    Column("guest_hash", String(64), ForeignKey("sessions.token_hash")),
)
url_features = Table(
    "url_features",
    metadata,
    Column(
        "feature_id",
        BigInteger,
        Identity(always=True),
        primary_key=True,
        nullable=False,
    ),
    Column("check_id", BigInteger, ForeignKey("url_checks.check_id"), nullable=False),
    Column("url_length", Integer, nullable=True),
    Column("domain_length", Integer, nullable=True),
    Column("path_length", Integer, nullable=True),
    Column("query_length", Integer, nullable=True),
    Column("dot_count", Integer, nullable=True),
    Column("hyphen_count", Integer, nullable=True),
    Column("underscore_count", Integer, nullable=True),
    Column("at_symbol_count", Integer, nullable=True),
    Column("slash_count", Integer, nullable=True),
    Column("digit_count", Integer, nullable=True),
    Column("digit_ratio", Numeric(7, 6), nullable=True),
    Column("subdomain_count", Integer, nullable=True),
    Column("domain_hyphen_count", Integer, nullable=True),
    Column("has_ip", Boolean, nullable=True),
    Column("has_at_symbol", Boolean, nullable=True),
    Column("keyword_count", Integer, nullable=True),
    Column("suspicious_keyword_count", Integer, nullable=True),
    Column("has_suspicious_keyword", Boolean, nullable=True),
    Column("has_https", Boolean, nullable=True),
    Column("feature_values", JSONB(none_as_null=True), nullable=True),
    Column("created_at", DateTime(timezone=True), nullable=False),
)
prediction_results = Table(
    "prediction_results",
    metadata,
    Column(
        "prediction_id",
        BigInteger,
        Identity(always=True),
        primary_key=True,
        nullable=False,
    ),
    Column("check_id", BigInteger, ForeignKey("url_checks.check_id"), nullable=False),
    Column(
        "model_id", BigInteger, ForeignKey("model_versions.model_id"), nullable=False
    ),
    Column("predicted_label", String(20), nullable=False),
    Column("phishing_probability", Numeric(7, 6), nullable=False),
    Column("risk_level", String(20), nullable=False),
    Column("threshold_used", Numeric(7, 6), nullable=True),
    Column("risk_threshold_low", Numeric(7, 6), nullable=True),
    Column("risk_threshold_high", Numeric(7, 6), nullable=True),
    Column("shap_explanation", JSONB(none_as_null=True), nullable=True),
    Column("predicted_at", DateTime(timezone=True), nullable=False),
)
phishing_reports = Table(
    "phishing_reports",
    metadata,
    Column(
        "report_id", BigInteger, Identity(always=True), primary_key=True, nullable=False
    ),
    Column("check_id", BigInteger, ForeignKey("url_checks.check_id"), nullable=False),
    Column("user_id", BigInteger, ForeignKey("users.user_id"), nullable=True),
    Column("reason", Text, nullable=True),
    Column("status", String(20), nullable=False),
    Column("reported_at", DateTime(timezone=True), nullable=False),
    Column("reviewed_at", DateTime(timezone=True), nullable=True),
)
alerts = Table(
    "alerts",
    metadata,
    Column(
        "alert_id", BigInteger, Identity(always=True), primary_key=True, nullable=False
    ),
    Column("check_id", BigInteger, ForeignKey("url_checks.check_id"), nullable=False),
    Column("user_id", BigInteger, ForeignKey("users.user_id"), nullable=True),
    Column("alert_type", String(30), nullable=False),
    Column("message", Text, nullable=False),
    Column("severity", String(20), nullable=False),
    Column("is_read", Boolean, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
)
