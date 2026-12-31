from scripts.verify_live import test_env

test_env()

import pytest


@pytest.fixture(autouse=True)
def isolated_feeds(tmp_path, monkeypatch):
    from app.services import reputation
    monkeypatch.setattr(reputation, "ROOT", tmp_path)
