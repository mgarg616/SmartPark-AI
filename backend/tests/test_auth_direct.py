"""
Direct Unit Tests for SmartPark AI Authentication and Role Security
Does not use Starlette TestClient (avoids Python 3.14 Windows anyio deadlock).
"""
import os
import tempfile
from unittest.mock import patch

from app.services.auth_service import (
    register_user,
    authenticate_user,
    reset_user_password,
    has_admin_user,
    setup_initial_admin,
    create_access_token,
    decode_token,
    get_user,
    _load_users,
    _save_users
)
from app.api.endpoints.auth import (
    login, register, setup_admin, forgot_password, reset_password,
    LoginRequest, RegisterRequest, SetupAdminRequest, ForgotPasswordRequest, ResetPasswordRequest
)
from fastapi import HTTPException


def run_all_tests():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_users = os.path.join(tmpdir, "users.json")
        tmp_secret = os.path.join(tmpdir, ".jwt_secret")

        with patch("app.services.auth_service.USERS_FILE", tmp_users), \
             patch("app.services.auth_service.SECRET_FILE", tmp_secret):

            print("--- Test 1: Register Normal User (Driver) ---")
            ok = register_user("testdriver", "driver@smartpark.ai", "SecretPass123")
            assert ok is True
            user = get_user("testdriver")
            assert user is not None
            assert user["role"] == "user", "Driver must have role 'user'"
            assert user["email"] == "driver@smartpark.ai"
            assert "SecretPass123" not in str(user), "Plaintext password must not be stored"
            print("  PASSED: Driver registered with role 'user', password hashed.")

            print("--- Test 2: Duplicate Registration Prevention ---")
            dup_user = register_user("testdriver", "another@smartpark.ai", "SecretPass123")
            assert dup_user is False, "Duplicate username must be rejected"
            dup_email = register_user("newuser", "driver@smartpark.ai", "SecretPass123")
            assert dup_email is False, "Duplicate email must be rejected"
            print("  PASSED: Duplicate username and email both rejected.")

            print("--- Test 3: Login via Username & Email ---")
            auth_by_user = authenticate_user("testdriver", "SecretPass123")
            assert auth_by_user is not None
            assert auth_by_user["username"] == "testdriver"

            auth_by_email = authenticate_user("driver@smartpark.ai", "SecretPass123")
            assert auth_by_email is not None
            assert auth_by_email["username"] == "testdriver"

            wrong_auth = authenticate_user("testdriver", "WrongPassword")
            assert wrong_auth is None
            print("  PASSED: Both username and email authentication work.")

            print("--- Test 4: Account Lockout after 5 Failed Attempts ---")
            for _ in range(5):
                authenticate_user("testdriver", "WrongPassword")
            # 6th attempt with correct password should fail because locked
            locked_auth = authenticate_user("testdriver", "SecretPass123")
            assert locked_auth is None, "Account should be locked out after 5 failures"
            print("  PASSED: Account successfully locked after 5 failed attempts.")

            print("--- Test 5: Password Reset Unlocks & Updates Password ---")
            reset_ok = reset_user_password("testdriver", "BrandNewPass456")
            assert reset_ok is True
            # Now should authenticate with new password and be unlocked
            unlocked = authenticate_user("testdriver", "BrandNewPass456")
            assert unlocked is not None
            print("  PASSED: Password reset successfully updated and cleared lockout.")

            print("--- Test 6: Role Security & Admin Setup ---")
            assert has_admin_user() is False, "No admin should exist yet"
            
            # First-run admin creation
            admin = setup_initial_admin("superadmin", "admin@smartpark.ai", "AdminPassWord999")
            assert admin["role"] == "admin"
            assert has_admin_user() is True
            print("  PASSED: Initial admin setup works without manual env vars.")

            # Test that register endpoint NEVER assigns admin
            reg_req = RegisterRequest(username="attempt_admin", email="hacker@test.com", password="password123")
            reg_resp = register(reg_req)
            assert reg_resp.role == "user", "Registration endpoint must strictly enforce 'user' role"
            print("  PASSED: Endpoint forces 'user' role regardless of request.")

            # Test setup-admin blocks non-first-run
            try:
                setup_admin(SetupAdminRequest(username="hacker2", email="h@test.com", password="password123"))
                assert False, "Should have raised 403 because admin already exists"
            except HTTPException as e:
                assert e.status_code == 403
                print("  PASSED: Blocked unauthorized second admin creation (403 Forbidden).")

            print("--- Test 7: Forgot Password and Reset Flow ---")
            # Default secure mode: must NOT expose reset_token in response
            with patch("app.api.endpoints.auth.settings.DEV_EXPOSE_RESET_TOKEN", False):
                fp_secure = forgot_password(ForgotPasswordRequest(identifier="driver@smartpark.ai"))
                assert fp_secure.reset_token is None

            # Explicit dev mode: exposes reset_token for offline demo testing
            with patch("app.api.endpoints.auth.settings.DEV_EXPOSE_RESET_TOKEN", True):
                fp_resp = forgot_password(ForgotPasswordRequest(identifier="driver@smartpark.ai"))
                assert fp_resp.reset_token is not None

            # Reset password using token
            rp_resp = reset_password(ResetPasswordRequest(reset_token=fp_resp.reset_token, new_password="FinalPassword789"))
            assert "successfully" in rp_resp["message"]

            # Login with new password
            final_auth = authenticate_user("driver@smartpark.ai", "FinalPassword789")
            assert final_auth is not None
            print("  PASSED: Forgot password -> Token -> Reset password flow verified.")

    print("\nALL 7 AUTH & ROLE SECURITY SUITES PASSED!")


def test_auth_and_role_security_direct():
    run_all_tests()


if __name__ == "__main__":
    run_all_tests()
