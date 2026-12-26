"""
Authentication API Endpoints for SmartPark AI
"""

import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel

from app.core.config import settings
from app.models.auth_schemas import LoginRequest, RegisterRequest, TokenResponse, UserInfo
from app.services.auth_service import (
    authenticate_user,
    register_user,
    create_access_token,
    decode_token,
    get_user,
    has_admin_user,
    setup_initial_admin,
    reset_user_password,
)

router = APIRouter()
_bearer = HTTPBearer(auto_error=False)

# ── In-memory reset token store ────────────────────────────────────────────────
# Maps token → {username, expires_at}
# Simple and stateless enough for a college project.
_reset_tokens: dict = {}
RESET_TOKEN_EXPIRE_MINUTES = 30


# ── Dependency helpers ─────────────────────────────────────────────────────────

def _require_auth(credentials: HTTPAuthorizationCredentials = Depends(_bearer)):
    if not credentials:
        raise HTTPException(status_code=403, detail="Authentication required")
    payload = decode_token(credentials.credentials)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return payload


def require_admin(credentials: HTTPAuthorizationCredentials = Depends(_bearer)):
    payload = _require_auth(credentials)
    if payload.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")
    return payload


# ── Login ──────────────────────────────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse, summary="Login with username or email + password")
def login(req: LoginRequest):
    """
    Accepts either username or email as the identifier.
    Returns a JWT on success. Locks account after 5 failed attempts.
    """
    user = authenticate_user(req.username, req.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=(
                "Incorrect username/email or password. "
                "After 5 failed attempts the account is temporarily locked."
            ),
        )
    token = create_access_token(user["username"], user["role"])
    return TokenResponse(
        access_token=token,
        username=user["username"],
        role=user["role"],
    )


# ── Register ───────────────────────────────────────────────────────────────────

@router.post("/register", response_model=TokenResponse, summary="Register a new Driver account")
def register(req: RegisterRequest):
    """
    Registers a new user. Role is always 'user' (Driver).
    Admins must be created via /auth/setup-admin or the CLI script.
    """
    try:
        ok = register_user(req.username, req.email, req.password, role="user")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    if not ok:
        raise HTTPException(
            status_code=409,
            detail="Username or email is already taken. Please choose a different one.",
        )
    token = create_access_token(req.username, "user")
    return TokenResponse(
        access_token=token,
        username=req.username,
        role="user",
    )


# ── Current user info ──────────────────────────────────────────────────────────

@router.get("/me", response_model=UserInfo, summary="Get current authenticated user info")
def get_me(payload=Depends(_require_auth)):
    user = get_user(payload["sub"])
    return UserInfo(
        username=payload["sub"],
        email=user.get("email", "") if user else "",
        role=payload.get("role", "user"),
    )


# ── Logout ─────────────────────────────────────────────────────────────────────

@router.post("/logout", summary="Logout (client must delete token)")
def logout():
    # JWT is stateless. Client deletes the stored token.
    return {"message": "Logged out successfully. Please clear your stored token."}


# ── First-run Admin Setup ──────────────────────────────────────────────────────

class SetupAdminRequest(BaseModel):
    username: str
    email: str
    password: str
    admin_secret: Optional[str] = None  # optional: existing admins must provide their token


@router.post("/setup-admin", response_model=TokenResponse, summary="Create or promote the first Administrator")
def setup_admin(req: SetupAdminRequest):
    """
    - If NO admin exists: allows creating the first admin account (first-run setup).
    - If an admin already exists: strictly returns 403 Forbidden. Use the CLI script
      (python backend/scripts/create_admin.py) to add additional administrators.
    """
    if has_admin_user():
        raise HTTPException(
            status_code=403,
            detail=(
                "An administrator already exists. "
                "To add another admin, ask an existing admin to use the CLI script: "
                "python backend/scripts/create_admin.py"
            ),
        )

    if not req.username or not req.email or not req.password:
        raise HTTPException(status_code=422, detail="username, email and password are all required.")

    if len(req.password) < 8:
        raise HTTPException(status_code=422, detail="Password must be at least 8 characters.")

    admin = setup_initial_admin(req.username, req.email, req.password)
    token = create_access_token(admin["username"], "admin")
    return TokenResponse(
        access_token=token,
        username=admin["username"],
        role="admin",
    )


@router.get("/has-admin", summary="Check whether an administrator account exists")
def has_admin():
    """Used by the frontend to decide whether to show the first-run admin setup form."""
    return {"has_admin": has_admin_user()}


# ── Forgot Password ────────────────────────────────────────────────────────────

class ForgotPasswordRequest(BaseModel):
    identifier: str  # username or email


class ForgotPasswordResponse(BaseModel):
    message: str
    reset_token: Optional[str] = None  # returned in dev mode for easy testing


@router.post("/forgot-password", response_model=ForgotPasswordResponse,
             summary="Request a password reset token")
def forgot_password(req: ForgotPasswordRequest):
    """
    Generates a one-time password reset token valid for 30 minutes.
    Always returns a generic message to prevent username/email enumeration.
    Set DEV_EXPOSE_RESET_TOKEN=true in your local environment to return the
    token in the response for offline/demo testing without an email server.
    """
    generic_message = (
        "If an account matching that username or email exists, "
        "a password reset token has been generated."
    )
    user = get_user(req.identifier)
    if not user:
        return ForgotPasswordResponse(message=generic_message)

    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=RESET_TOKEN_EXPIRE_MINUTES)
    _reset_tokens[token] = {
        "username": user["username"],
        "expires_at": expires_at,
    }

    if settings.DEV_EXPOSE_RESET_TOKEN:
        return ForgotPasswordResponse(
            message=(
                f"{generic_message} (Dev mode: token expires in "
                f"{RESET_TOKEN_EXPIRE_MINUTES} minutes.)"
            ),
            reset_token=token,
        )

    return ForgotPasswordResponse(message=generic_message)


# ── Reset Password ─────────────────────────────────────────────────────────────

class ResetPasswordRequest(BaseModel):
    reset_token: str
    new_password: str


@router.post("/reset-password", summary="Reset password using a reset token")
def reset_password(req: ResetPasswordRequest):
    """
    Accepts the reset_token from /auth/forgot-password and sets a new password.
    """
    entry = _reset_tokens.get(req.reset_token)
    if not entry:
        raise HTTPException(status_code=400, detail="Invalid or already used reset token.")

    if datetime.now(timezone.utc) > entry["expires_at"]:
        _reset_tokens.pop(req.reset_token, None)
        raise HTTPException(status_code=400, detail="Reset token has expired. Please request a new one.")

    if len(req.new_password) < 8:
        raise HTTPException(status_code=422, detail="New password must be at least 8 characters.")

    ok = reset_user_password(entry["username"], req.new_password)
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to update password. Please try again.")

    # Invalidate the token after use
    _reset_tokens.pop(req.reset_token, None)
    return {"message": "Password reset successfully. You can now log in with your new password."}
