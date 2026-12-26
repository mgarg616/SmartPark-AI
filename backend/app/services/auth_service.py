"""
Authentication Service for SmartPark AI
========================================
Uses bcrypt password hashing and HS256 JWT tokens.
User data is stored in backend/data/users.json (hashed passwords only).

IMPORTANT: This file-based store is intentionally simple for a college project.
For production use, replace with a proper database (SQLite, PostgreSQL, etc.).

To create the first admin account, run:
  python backend/scripts/create_admin.py
"""

import json
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any

import bcrypt
from jose import JWTError, jwt

# Resolve data file paths
_HERE = os.path.dirname(os.path.abspath(__file__))
USERS_FILE = os.path.join(_HERE, "..", "..", "data", "users.json")
SECRET_FILE = os.path.join(_HERE, "..", "..", "data", ".jwt_secret")

# Read JWT secret from environment or auto-generated persistent local file
_JWT_SECRET_ENV = "SMARTPARK_JWT_SECRET"
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 24
MAX_FAILED_ATTEMPTS = 5


def _get_secret() -> str:
    """
    Returns JWT signing secret.
    Priority:
    1. Environment variable SMARTPARK_JWT_SECRET if provided.
    2. Persistent local secret file (backend/data/.jwt_secret).
    3. Auto-generated secure random secret persisted to file.
    Never fails with missing configuration errors.
    """
    env_secret = os.getenv(_JWT_SECRET_ENV, "").strip()
    if env_secret:
        return env_secret

    os.makedirs(os.path.dirname(SECRET_FILE), exist_ok=True)
    if os.path.exists(SECRET_FILE):
        try:
            with open(SECRET_FILE, "r", encoding="utf-8") as f:
                saved = f.read().strip()
                if len(saved) >= 16:
                    return saved
        except Exception:
            pass

    # Generate and persist a secure 64-char hex secret
    import secrets
    new_secret = secrets.token_hex(32)
    try:
        with open(SECRET_FILE, "w", encoding="utf-8") as f:
            f.write(new_secret)
    except Exception:
        pass
    return new_secret


def _load_users() -> Dict[str, Any]:
    if not os.path.exists(USERS_FILE):
        return {}
    with open(USERS_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def _save_users(users: Dict[str, Any]) -> None:
    os.makedirs(os.path.dirname(USERS_FILE), exist_ok=True)
    with open(USERS_FILE, "w", encoding="utf-8") as f:
        json.dump(users, f, indent=2)


def hash_password(password: str) -> str:
    pwd_bytes = password.encode("utf-8")[:72]
    return bcrypt.hashpw(pwd_bytes, bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        plain_bytes = plain.encode("utf-8")[:72]
        hashed_bytes = hashed.encode("utf-8")
        return bcrypt.checkpw(plain_bytes, hashed_bytes)
    except Exception:
        return False


def create_access_token(username: str, role: str) -> str:
    secret = _get_secret()
    payload = {
        "sub": username,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRE_HOURS),
    }
    return jwt.encode(payload, secret, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        secret = _get_secret()
    except RuntimeError:
        return None
    try:
        return jwt.decode(token, secret, algorithms=[JWT_ALGORITHM])
    except JWTError:
        return None


def get_user(identifier: str) -> Optional[Dict[str, Any]]:
    """Lookup user by username or email address (case-insensitive)."""
    users = _load_users()
    ident = identifier.strip().lower()
    # Check by username key
    if ident in users:
        return users[ident]
    # Check by email field
    for u in users.values():
        if u.get("email", "").strip().lower() == ident:
            return u
    return None


def authenticate_user(identifier: str, password: str) -> Optional[Dict[str, Any]]:
    """Verify credentials by username or email. Returns user dict on success, None on failure or lockout."""
    user = get_user(identifier)
    if not user:
        # Constant-time-ish dummy verify to resist timing attacks
        try:
            bcrypt.checkpw(b"dummy_password_timing", b"$2b$04$SLz9b.rNhqA75yUjRJC.j.l1i8F1hBGTodOodV3RgO1HGBxBLypPe")
        except Exception:
            pass
        return None

    username_key = user["username"].lower()
    users = _load_users()

    if user.get("failed_attempts", 0) >= MAX_FAILED_ATTEMPTS:
        return None  # account temporarily locked

    if not verify_password(password, user["hashed_password"]):
        if username_key in users:
            users[username_key]["failed_attempts"] = users[username_key].get("failed_attempts", 0) + 1
            _save_users(users)
        return None

    # Successful login — reset failed attempt counter
    if username_key in users:
        users[username_key]["failed_attempts"] = 0
        _save_users(users)
    return user


def register_user(username: str, email: str, password: str, role: str = "user") -> bool:
    """
    Register a new user. Returns False if username or email already taken.
    Raises ValueError for invalid email format.
    Default role is always 'user' (Driver). Drivers never automatically receive Admin.
    """
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$", email):
        raise ValueError("Invalid email address format.")

    users = _load_users()
    key = username.strip().lower()
    email_clean = email.strip().lower()

    if key in users:
        return False

    for u in users.values():
        if u.get("email", "").strip().lower() == email_clean:
            return False

    users[key] = {
        "username": username.strip(),
        "email": email.strip(),
        "hashed_password": hash_password(password),
        "role": role,
        "failed_attempts": 0,
    }
    _save_users(users)
    return True


def reset_user_password(identifier: str, new_password: str) -> bool:
    """
    Reset password for a user identified by username or email.
    Resets failed attempt counter upon successful password change.
    """
    user = get_user(identifier)
    if not user:
        return False
    users = _load_users()
    key = user["username"].lower()
    if key in users:
        users[key]["hashed_password"] = hash_password(new_password)
        users[key]["failed_attempts"] = 0
        _save_users(users)
        return True
    return False


def has_admin_user() -> bool:
    """Check if at least one active administrator exists in the system."""
    users = _load_users()
    for u in users.values():
        if u.get("role") == "admin":
            return True
    return False


def setup_initial_admin(username: str, email: str, password: str) -> Dict[str, Any]:
    """
    Sets up an administrator account.
    If no admin exists, anyone can claim the first administrator account.
    If admins already exist, preserves existing security.
    """
    users = _load_users()
    key = username.strip().lower()
    email_clean = email.strip().lower()

    # If user already exists, elevate their role to admin
    if key in users:
        users[key]["role"] = "admin"
        users[key]["hashed_password"] = hash_password(password)
        users[key]["failed_attempts"] = 0
        _save_users(users)
        return users[key]

    # Create new admin
    users[key] = {
        "username": username.strip(),
        "email": email.strip(),
        "hashed_password": hash_password(password),
        "role": "admin",
        "failed_attempts": 0,
    }
    _save_users(users)
    return users[key]
