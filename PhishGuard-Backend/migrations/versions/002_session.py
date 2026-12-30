from alembic import op

revision = "002"
down_revision = "001"


def upgrade():
    op.execute("""
    CREATE TABLE sessions (
      token_hash VARCHAR(64) PRIMARY KEY,
      user_id BIGINT REFERENCES users ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX ix_session_user ON sessions(user_id);
    CREATE INDEX ix_session_expiry ON sessions(expires_at);
    ALTER TABLE url_checks ADD COLUMN guest_hash VARCHAR(64)
      REFERENCES sessions(token_hash) ON DELETE SET NULL;
    ALTER TABLE url_checks ADD CHECK (guest_hash IS NULL OR user_id IS NULL);
    CREATE INDEX ix_guest ON url_checks(guest_hash) WHERE guest_hash IS NOT NULL;
    CREATE UNIQUE INDEX uq_pending ON phishing_reports(user_id,check_id) WHERE status='pending';
    """)


def downgrade():
    op.execute(
        "DROP INDEX uq_pending; ALTER TABLE url_checks DROP COLUMN guest_hash; DROP TABLE sessions"
    )
