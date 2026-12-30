

-- ============================================================
-- 1. USERS
-- Quản lý tài khoản người dùng và quản trị viên
-- ============================================================

CREATE TABLE users (
    user_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash TEXT NOT NULL,

    role VARCHAR(20) NOT NULL DEFAULT 'user'
        CHECK (role IN ('user', 'admin')),

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_users_email UNIQUE (email)
);


-- ============================================================
-- 2. MODEL VERSIONS
-- Quản lý các phiên bản mô hình Machine Learning
-- XGBoost, Random Forest, ...
-- ============================================================

CREATE TABLE model_versions (
    model_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    model_name VARCHAR(100) NOT NULL,
    version VARCHAR(50) NOT NULL,
    algorithm VARCHAR(50) NOT NULL,

    accuracy NUMERIC(7,6),
    precision_score NUMERIC(7,6),
    recall_score NUMERIC(7,6),
    f1_score NUMERIC(7,6),
    roc_auc NUMERIC(7,6),

    model_path TEXT,

    is_active BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_model_version
        UNIQUE (model_name, version),

    CONSTRAINT chk_model_metrics CHECK (
        (accuracy IS NULL OR accuracy BETWEEN 0 AND 1)
        AND
        (precision_score IS NULL OR precision_score BETWEEN 0 AND 1)
        AND
        (recall_score IS NULL OR recall_score BETWEEN 0 AND 1)
        AND
        (f1_score IS NULL OR f1_score BETWEEN 0 AND 1)
        AND
        (roc_auc IS NULL OR roc_auc BETWEEN 0 AND 1)
    )
);


-- Mỗi model_name chỉ có một phiên bản active

CREATE UNIQUE INDEX uq_active_model
ON model_versions(model_name)
WHERE is_active = TRUE;


-- ============================================================
-- 3. URL CHECKS
-- Lưu thông tin và lịch sử kiểm tra URL
-- ============================================================

CREATE TABLE url_checks (
    check_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT,

    original_url TEXT NOT NULL,
    normalized_url TEXT NOT NULL,

    domain VARCHAR(255),

    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'processing',
                'completed',
                'failed'
            )
        ),

    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_urlcheck_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE SET NULL,

    CONSTRAINT chk_original_url
        CHECK (LENGTH(TRIM(original_url)) > 0),

    CONSTRAINT chk_normalized_url
        CHECK (LENGTH(TRIM(normalized_url)) > 0)
);


-- ============================================================
-- 4. URL FEATURES
-- Lưu các đặc trưng được trích xuất từ URL
-- Phục vụ Feature Engineering và XGBoost
-- ============================================================

CREATE TABLE url_features (
    feature_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    check_id BIGINT NOT NULL UNIQUE,

    -- Nhóm 1: Đặc trưng độ dài

    url_length INTEGER,
    domain_length INTEGER,
    path_length INTEGER,
    query_length INTEGER,

    -- Nhóm 2: Đặc trưng ký tự

    dot_count INTEGER,
    hyphen_count INTEGER,
    underscore_count INTEGER,
    at_symbol_count INTEGER,
    slash_count INTEGER,
    digit_count INTEGER,
    digit_ratio NUMERIC(7,6),

    -- Nhóm 3: Đặc trưng tên miền

    subdomain_count INTEGER,
    domain_hyphen_count INTEGER,

    has_ip BOOLEAN,
    has_at_symbol BOOLEAN,

    -- Nhóm 4: Đặc trưng từ khóa

    keyword_count INTEGER,
    suspicious_keyword_count INTEGER,
    has_suspicious_keyword BOOLEAN,

    -- Nhóm 5: Đặc trưng giao thức

    has_https BOOLEAN,

    -- Lưu toàn bộ vector đặc trưng dạng JSON

    feature_values JSONB,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_feature_check
        FOREIGN KEY (check_id)
        REFERENCES url_checks(check_id)
        ON DELETE CASCADE,

    -- Kiểm tra các giá trị số không âm

    CONSTRAINT chk_feature_counts CHECK (
        (url_length IS NULL OR url_length >= 0)
        AND (domain_length IS NULL OR domain_length >= 0)
        AND (path_length IS NULL OR path_length >= 0)
        AND (query_length IS NULL OR query_length >= 0)
        AND (dot_count IS NULL OR dot_count >= 0)
        AND (hyphen_count IS NULL OR hyphen_count >= 0)
        AND (underscore_count IS NULL OR underscore_count >= 0)
        AND (at_symbol_count IS NULL OR at_symbol_count >= 0)
        AND (slash_count IS NULL OR slash_count >= 0)
        AND (digit_count IS NULL OR digit_count >= 0)
        AND (subdomain_count IS NULL OR subdomain_count >= 0)
        AND (domain_hyphen_count IS NULL OR domain_hyphen_count >= 0)
        AND (keyword_count IS NULL OR keyword_count >= 0)
        AND (suspicious_keyword_count IS NULL OR suspicious_keyword_count >= 0)
    ),

    CONSTRAINT chk_digit_ratio
        CHECK (
            digit_ratio IS NULL
            OR digit_ratio BETWEEN 0 AND 1
        )
);


-- ============================================================
-- 5. PREDICTION RESULTS
-- Lưu kết quả dự đoán của các mô hình Machine Learning
-- ============================================================

CREATE TABLE prediction_results (
    prediction_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    check_id BIGINT NOT NULL,
    model_id BIGINT NOT NULL,

    -- Nhãn phân loại

    predicted_label VARCHAR(20) NOT NULL
        CHECK (
            predicted_label IN ('benign', 'phishing')
        ),

    -- Xác suất phishing

    phishing_probability NUMERIC(7,6) NOT NULL
        CHECK (
            phishing_probability BETWEEN 0 AND 1
        ),

    -- Mức độ rủi ro

    risk_level VARCHAR(20) NOT NULL
        CHECK (
            risk_level IN (
                'safe',
                'suspicious',
                'dangerous'
            )
        ),

    -- Ngưỡng phân loại phishing

    threshold_used NUMERIC(7,6)
        CHECK (
            threshold_used BETWEEN 0 AND 1
        ),

    -- Hai ngưỡng xác định mức độ rủi ro

    risk_threshold_low NUMERIC(7,6),
    risk_threshold_high NUMERIC(7,6),

    -- Giải thích kết quả bằng SHAP

    shap_explanation JSONB,

    predicted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_prediction_check
        FOREIGN KEY (check_id)
        REFERENCES url_checks(check_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_prediction_model
        FOREIGN KEY (model_id)
        REFERENCES model_versions(model_id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_risk_thresholds CHECK (
        (
            risk_threshold_low IS NULL
            AND risk_threshold_high IS NULL
        )
        OR
        (
            risk_threshold_low BETWEEN 0 AND 1
            AND risk_threshold_high BETWEEN 0 AND 1
            AND risk_threshold_low < risk_threshold_high
        )
    )
);


-- ============================================================
-- 6. PHISHING REPORTS
-- Quản lý các báo cáo URL có dấu hiệu lừa đảo
-- ============================================================

CREATE TABLE phishing_reports (
    report_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    check_id BIGINT NOT NULL,
    user_id BIGINT,

    reason TEXT,

    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'reviewing',
                'confirmed',
                'rejected'
            )
        ),

    reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,

    CONSTRAINT fk_report_check
        FOREIGN KEY (check_id)
        REFERENCES url_checks(check_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_report_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE SET NULL,

    CONSTRAINT chk_reviewed_at
        CHECK (
            reviewed_at IS NULL
            OR reviewed_at >= reported_at
        )
);


-- ============================================================
-- 7. ALERTS
-- Quản lý cảnh báo URL phishing cho người dùng
-- ============================================================

CREATE TABLE alerts (
    alert_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    check_id BIGINT NOT NULL,
    user_id BIGINT,

    alert_type VARCHAR(30) NOT NULL,

    message TEXT NOT NULL,

    severity VARCHAR(20) NOT NULL
        CHECK (
            severity IN (
                'low',
                'medium',
                'high',
                'critical'
            )
        ),

    is_read BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_alert_check
        FOREIGN KEY (check_id)
        REFERENCES url_checks(check_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_alert_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE SET NULL
);


-- ============================================================
-- 8. INDEXES
-- Tối ưu tốc độ truy vấn dữ liệu
-- ============================================================

-- USERS

CREATE UNIQUE INDEX idx_users_email_lower
ON users(LOWER(email));

CREATE INDEX idx_users_role
ON users(role);


-- URL CHECKS

CREATE INDEX idx_url_checks_user
ON url_checks(user_id);

CREATE INDEX idx_url_checks_checked_at
ON url_checks(checked_at DESC);

CREATE INDEX idx_url_checks_status
ON url_checks(status);

CREATE INDEX idx_url_checks_domain
ON url_checks(domain);


-- URL FEATURES

-- check_id đã có index do UNIQUE


-- PREDICTION RESULTS

CREATE INDEX idx_prediction_check
ON prediction_results(check_id);

CREATE INDEX idx_prediction_model
ON prediction_results(model_id);

CREATE INDEX idx_prediction_date
ON prediction_results(predicted_at DESC);

CREATE INDEX idx_prediction_label
ON prediction_results(predicted_label);

CREATE INDEX idx_prediction_risk
ON prediction_results(risk_level);


-- PHISHING REPORTS

CREATE INDEX idx_reports_check
ON phishing_reports(check_id);

CREATE INDEX idx_reports_user
ON phishing_reports(user_id);

CREATE INDEX idx_reports_status
ON phishing_reports(status);

CREATE INDEX idx_reports_date
ON phishing_reports(reported_at DESC);


-- ALERTS

CREATE INDEX idx_alerts_check
ON alerts(check_id);

CREATE INDEX idx_alerts_user_read
ON alerts(user_id, is_read);

CREATE INDEX idx_alerts_created_at
ON alerts(created_at DESC);


-- ============================================================
-- 9. AUTOMATIC UPDATED_AT
-- Tự động cập nhật thời gian sửa đổi tài khoản
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();


