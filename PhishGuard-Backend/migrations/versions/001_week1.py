from pathlib import Path
from alembic import op

revision = "001"
down_revision = None


def upgrade():
    # Alembic quản lý transaction, bao gồm cả hàm và trigger của tuần 1.
    sql = (
        Path(__file__).parents[1].joinpath("week1.sql").read_text(encoding="utf-8-sig")
    )
    op.get_bind().exec_driver_sql(sql)


def downgrade():
    raise RuntimeError("Giữ dữ liệu tuần 1. Khôi phục bản sao lưu nếu cần.")
