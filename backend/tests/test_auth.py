"""
Authentication Tests for SmartPark AI
"""
import os
import json
import pytest
from unittest.mock import patch
from fastapi.testclient import TestClient

# Set JWT secret before importing app so auth_service picks it up
os.environ["SMARTPARK_JWT_SECRET"] = "test-secret-key-for-unit-tests-only-not-for-production"

from app.main import app

client = TestClient(app)


# ---------------------------------------------------------------------------
# Login Tests
# ---------------------------------------------------------------------------

def test_login_missing_fields():
    res = client.post("/api/auth/login", json={"username": "admin"})
    assert res.status_code == 422  # Pydantic validation error (missing password)


def test_login_invalid_credentials(tmp_path):
    users_file = tmp_path / "users.json"
    with patch("app.services.auth_service.USERS_FILE", str(users_file)):
        res = client.post("/api/auth/login", json={"username": "nobody", "password": "wrongpass"})
    assert res.status_code == 401


def test_login_short_password_rejected():
    res = client.post("/api/auth/login", json={"username": "user", "password": "abc"})
    assert res.status_code == 422  # min_length=6


# ---------------------------------------------------------------------------
# Register + Login round-trip
# ---------------------------------------------------------------------------

def test_register_and_login(tmp_path):
    users_file = tmp_path / "users.json"
    with patch("app.services.auth_service.USERS_FILE", str(users_file)):
        # Register
        res = client.post("/api/auth/register", json={
            "username": "testuser",
            "email": "test@example.com",
            "password": "securepassword123"
        })
        assert res.status_code == 200, res.text
        data = res.json()
        assert "access_token" in data
        assert data["role"] == "user"
        assert data["username"] == "testuser"

        # Login
        res2 = client.post("/api/auth/login", json={
            "username": "testuser",
            "password": "securepassword123"
        })
        assert res2.status_code == 200, res2.text
        assert "access_token" in res2.json()


def test_register_duplicate_username(tmp_path):
    users_file = tmp_path / "users.json"
    with patch("app.services.auth_service.USERS_FILE", str(users_file)):
        client.post("/api/auth/register", json={
            "username": "dupeuser", "email": "a@b.com", "password": "password123"
        })
        res = client.post("/api/auth/register", json={
            "username": "dupeuser", "email": "c@d.com", "password": "password456"
        })
    assert res.status_code == 409


def test_register_invalid_email_rejected(tmp_path):
    users_file = tmp_path / "users.json"
    with patch("app.services.auth_service.USERS_FILE", str(users_file)):
        res = client.post("/api/auth/register", json={
            "username": "emailtest", "email": "notanemail", "password": "password123"
        })
    assert res.status_code == 422


def test_register_short_password_rejected(tmp_path):
    users_file = tmp_path / "users.json"
    with patch("app.services.auth_service.USERS_FILE", str(users_file)):
        res = client.post("/api/auth/register", json={
            "username": "shortpw", "email": "a@b.com", "password": "abc"
        })
    assert res.status_code == 422  # min_length=8


# ---------------------------------------------------------------------------
# /me endpoint
# ---------------------------------------------------------------------------

def test_me_without_auth_header():
    res = client.get("/api/auth/me")
    assert res.status_code == 403  # no credentials provided


def test_me_with_invalid_token():
    res = client.get("/api/auth/me", headers={"Authorization": "Bearer this.is.not.valid"})
    assert res.status_code == 401


def test_me_with_valid_token(tmp_path):
    users_file = tmp_path / "users.json"
    with patch("app.services.auth_service.USERS_FILE", str(users_file)):
        reg = client.post("/api/auth/register", json={
            "username": "meuser", "email": "me@test.com", "password": "password123"
        })
        token = reg.json()["access_token"]

    res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["username"] == "meuser"
    assert res.json()["role"] == "user"


# ---------------------------------------------------------------------------
# Logout
# ---------------------------------------------------------------------------

def test_logout_always_succeeds():
    res = client.post("/api/auth/logout")
    assert res.status_code == 200


# ---------------------------------------------------------------------------
# Password not stored in plaintext
# ---------------------------------------------------------------------------

def test_password_hashed_not_plaintext(tmp_path):
    users_file = tmp_path / "users.json"
    with patch("app.services.auth_service.USERS_FILE", str(users_file)):
        client.post("/api/auth/register", json={
            "username": "hashtest", "email": "hash@test.com", "password": "mysecretpassword"
        })
    with open(users_file) as f:
        data = json.load(f)
    stored = data.get("hashtest", {})
    # Plaintext password must NOT appear anywhere in the stored record
    assert "mysecretpassword" not in json.dumps(stored)
    # A bcrypt hash must be present
    assert stored.get("hashed_password", "").startswith("$2b$")


# ---------------------------------------------------------------------------
# Account lockout after repeated failures
# ---------------------------------------------------------------------------

def test_account_locked_after_max_failures(tmp_path):
    users_file = tmp_path / "users.json"
    with patch("app.services.auth_service.USERS_FILE", str(users_file)):
        client.post("/api/auth/register", json={
            "username": "lockme", "email": "lock@test.com", "password": "validpassword123"
        })
        for _ in range(5):
            client.post("/api/auth/login", json={"username": "lockme", "password": "wrongpass"})
        # 6th attempt with correct password — still locked
        res = client.post("/api/auth/login", json={"username": "lockme", "password": "validpassword123"})
    assert res.status_code == 401
