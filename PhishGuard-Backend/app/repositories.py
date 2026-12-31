"""Đọc đúng phạm vi trước khi chuyển dữ liệu sang JSON."""

from app.services.reputation import FILES, STATES
from sqlalchemy import select, true, false, and_
from pydantic import ValidationError
from app import models as m, schemas as s


def public_row(row):
    d = {
        key: str(v) if key.endswith("_id") and v is not None else v
        for key, v in row.items()
    }
    if d.get("predicted_label") == "benign":
        d["predicted_label"] = "legitimate"
    if "report_id" in d:
        d["status"] = {"confirmed": "approved", "reviewing": "pending"}.get(
            d["status"], d["status"]
        )
    if "severity" in d:
        d["severity"] = {"low": "info", "medium": "warning", "high": "warning"}.get(
            d["severity"], d["severity"]
        )
    # Không chuyển tiếp JSON tùy ý từ dữ liệu cũ.
    if d.get("feature_values") is not None:
        raw = d["feature_values"]
        d["feature_values"] = {
            k: d[k]
            for k in s.UrlFeaturesRow.model_fields
            if k not in ("feature_values", "created_at", "feature_id", "check_id")
            and d[k] is not None
        }
        if isinstance(raw, dict) and raw.get("version") == "lex-v1":
            d["feature_values"]["version"] = "lex-v1"
            for source in FILES:
                if raw.get(source) in STATES:
                    d["feature_values"][source] = raw[source]
    if d.get("shap_explanation") is not None:
        items = d["shap_explanation"]
        try:
            d["shap_explanation"] = (
                [s.Impact.model_validate(i) for i in items]
                if isinstance(items, list)
                else None
            )
        except ValidationError:
            d["shap_explanation"] = None
    return d


def build_snapshot(db, actor):
    uid = actor.uid
    admin = actor.role == "admin"
    c = m.url_checks.c
    owned = (
        (c.user_id == uid)
        if uid
        else and_(c.user_id.is_(None), c.guest_hash == actor.key)
    )
    where = true() if admin else owned
    checks = select(c.check_id).where(where)
    predictions = m.prediction_results.c
    models = select(predictions.model_id).where(predictions.check_id.in_(checks))

    def rows(table, dto, cond):
        cols = [table.c[k] for k in dto.model_fields]
        q = select(*cols).where(true() if admin else cond).order_by(cols[0].desc())
        return [public_row(row) for row in db.execute(q).mappings()]

    def private(t):
        if not uid:
            return false()
        return and_(t.c.check_id.in_(checks), t.c.user_id == uid)

    return s.Snapshot(
        current=str(uid) if uid else None,
        users=rows(m.users, s.UsersRow, m.users.c.user_id == uid),
        url_checks=rows(m.url_checks, s.UrlChecksRow, where),
        url_features=rows(
            m.url_features, s.UrlFeaturesRow, m.url_features.c.check_id.in_(checks)
        ),
        prediction_results=rows(
            m.prediction_results,
            s.PredictionResultsRow,
            predictions.check_id.in_(checks),
        ),
        model_versions=rows(
            m.model_versions,
            s.ModelVersionsRow,
            m.model_versions.c.model_id.in_(models),
        ),
        alerts=rows(m.alerts, s.AlertsRow, private(m.alerts)),
        phishing_reports=rows(
            m.phishing_reports, s.PhishingReportsRow, private(m.phishing_reports)
        ),
    )
