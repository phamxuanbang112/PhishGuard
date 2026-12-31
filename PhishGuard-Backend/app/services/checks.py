import httpx
from sqlalchemy.dialects.postgresql import insert
from fastapi import HTTPException
from app.config import cfg
from app.models import (
    url_checks as c,
    url_features,
    prediction_results,
    model_versions as models,
    alerts,
)
from app.security import lookup
from app.services.features import normalize, extract, VERSION
from app.services.predict import predict, classify, rules
from app.services.reputation import lookup_sources, final_risk


def save_result(db, cid, who, decision, sources):
    demo = decision.algorithm == "rules"
    name = "Quy tắc thử nghiệm" if demo else "XGBoost"
    q = insert(models).values(
        model_name=name, algorithm=decision.algorithm, version=decision.version
    )
    mid = db.scalar(
        q.on_conflict_do_update(
            index_elements=["model_name", "version"],
            set_={"algorithm": decision.algorithm},
        ).returning(models.c.model_id)
    )
    # Phiên bản hiện dùng gần nhất của từng họ mô hình.
    db.execute(
        models.update()
        .where(
            models.c.model_name == name, models.c.is_active, models.c.model_id != mid
        )
        .values(is_active=False)
    )
    db.execute(models.update().where(models.c.model_id == mid).values(is_active=True))
    score = round(decision.score, 6)
    label, risk = classify(score)
    risk = final_risk(risk, sources)
    db.execute(
        prediction_results.insert().values(
            check_id=cid,
            model_id=mid,
            predicted_label="benign" if label == "legitimate" else label,
            phishing_probability=score,
            risk_level=risk,
            threshold_used=cfg.binary,
            risk_threshold_low=cfg.low,
            risk_threshold_high=cfg.high,
            shap_explanation=decision.model_dump()["shap"],
        )
    )
    if who.role == "user" and risk != "safe":
        db.execute(
            alerts.insert().values(
                check_id=cid,
                user_id=who.uid,
                alert_type="url_risk",
                severity="critical" if risk == "dangerous" else "medium",
                message=("Trùng danh sách cảnh báo · " if "hit" in sources.values() else ("Quy tắc thử nghiệm · " if demo else ""))
                + f"Cần xem lại lượt kiểm tra #{cid}",
            )
        )


def check_url(db, who, raw):
    url, domain = normalize(raw)
    f = extract(url)
    cid = db.scalar(
        c.insert()
        .values(
            user_id=who.uid,
            guest_hash=None if who.uid else who.key,
            original_url=raw,
            normalized_url=url,
            domain=domain,
            status="pending",
        )
        .returning(c.c.check_id)
    )
    change = c.update().where(c.c.check_id == cid)
    db.execute(change.values(status="processing"))
    db.commit()  # Trả kết nối về pool trước khi gọi dịch vụ E.
    sources = lookup_sources(url)
    hit = "hit" in sources.values()
    try:
        decision = predict(url, f)
    except (httpx.HTTPError, ValueError):
        decision = rules(f) if hit else None
    try:
        if lookup(db, who.key) != who:
            raise HTTPException(401, "Phiên đã hết hạn")
        db.execute(
            url_features.insert().values(
                check_id=cid, **f, feature_values={"version": VERSION, **f, **sources}
            )
        )
        if decision:
            save_result(db, cid, who, decision, sources)
        db.execute(change.values(status="completed" if decision else "failed"))
        db.commit()
    except Exception:
        db.rollback()
        db.execute(change.values(status="failed"))
        db.commit()
        raise
    return cid
