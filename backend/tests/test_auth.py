from conftest import login, register


def test_register_and_login_round_trip(client):
    r = register(client)
    assert r.status_code == 201
    assert r.json()["username"] == "alice"

    r = login(client)
    assert r.status_code == 200
    body = r.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]


def test_register_rejects_credentials_in_query_string(client):
    """Regression (FS-1): passwords must never be accepted as URL query parameters."""
    r = client.post(
        "/auth/register",
        params={"username": "bob", "email": "bob@example.com", "password": "s3cret-pass"},
    )
    assert r.status_code == 422


def test_register_duplicate_username_returns_409(client):
    assert register(client).status_code == 201
    r = register(client, email="other@example.com")
    assert r.status_code == 409
    assert r.json()["error"] == "Username already exists"


def test_register_duplicate_email_returns_409(client):
    assert register(client).status_code == 201
    r = register(client, username="alice2")
    assert r.status_code == 409
    assert r.json()["error"] == "Email already exists"


def test_register_validates_input(client):
    assert register(client, password="short").status_code == 422
    assert register(client, email="not-an-email").status_code == 422
    assert register(client, username="").status_code == 422


def test_login_wrong_password_returns_401(client):
    register(client)
    r = login(client, password="wrong-password")
    assert r.status_code == 401
    assert r.json()["error"] == "Invalid email or password"


def test_login_unknown_user_returns_401(client):
    r = login(client, email="nobody@example.com")
    assert r.status_code == 401


def test_protected_route_requires_token(client):
    assert client.get("/profile/").status_code == 401


def test_protected_route_rejects_garbage_token(client):
    r = client.get("/profile/", headers={"Authorization": "Bearer not-a-jwt"})
    assert r.status_code == 401


def test_profile_returns_current_user(client, auth_headers):
    r = client.get("/profile/", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["email"] == "alice@example.com"
    assert "password_hash" not in r.json()
