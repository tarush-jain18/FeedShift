"""Shared fixtures: a throwaway SQLite database and a FastAPI TestClient.

Environment variables must be set before the application modules are imported,
because the database engine and JWT settings are read at import time.
"""

import os
import sys
import tempfile
from pathlib import Path

import pytest

_DB_FILE = Path(tempfile.mkdtemp()) / "feedshift_test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_DB_FILE}"
os.environ["SECRET_KEY"] = "test-secret-key-not-for-production"

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402

from database.connection import SessionLocal, engine  # noqa: E402
from main import app  # noqa: E402
from models.models import Base, Case, Evidence  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db():
    """Give every test an empty schema."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def case_with_evidence():
    """One case (correct verdict FALSE) with two evidence items."""
    db = SessionLocal()
    try:
        case = Case(
            title="Viral claim",
            content="Some viral content",
            category="science",
            difficulty="easy",
            correct_verdict="FALSE",
            explanation="Because the source was fabricated.",
        )
        db.add(case)
        db.flush()
        e1 = Evidence(case_id=case.id, type="post", title="Original post", content="...", credibility=20)
        e2 = Evidence(case_id=case.id, type="report", title="Agency report", content="...", credibility=90)
        db.add_all([e1, e2])
        db.commit()
        return {"case_id": case.id, "evidence_ids": [e1.id, e2.id]}
    finally:
        db.close()


def register(client, username="alice", email="alice@example.com", password="s3cret-pass"):
    return client.post(
        "/auth/register",
        json={"username": username, "email": email, "password": password},
    )


def login(client, email="alice@example.com", password="s3cret-pass"):
    return client.post("/auth/login", data={"username": email, "password": password})


@pytest.fixture
def auth_headers(client):
    assert register(client).status_code == 201
    token = login(client).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
