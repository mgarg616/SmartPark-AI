"""
Create Admin User Script
========================
Run this once to create your first admin account securely.
Usage:
  python backend/scripts/create_admin.py

You will be prompted for a username and password interactively.
The password is hashed with bcrypt and stored in backend/data/users.json.
Plaintext passwords are NEVER written to disk.
"""

import sys
import os
import getpass

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.auth_service import register_user, _load_users, _save_users

def main():
    print("=== SmartPark AI — Create Admin Account ===\n")
    username = input("Admin username (3-50 chars): ").strip()
    email = input("Admin email: ").strip()
    password = getpass.getpass("Admin password (min 8 chars, not echoed): ")
    confirm = getpass.getpass("Confirm password: ")

    if password != confirm:
        print("❌ Passwords do not match. Aborting.")
        sys.exit(1)
    if len(password) < 8:
        print("❌ Password must be at least 8 characters.")
        sys.exit(1)

    try:
        ok = register_user(username, email, password, role="admin")
    except ValueError as e:
        print(f"❌ {e}")
        sys.exit(1)

    if not ok:
        # User exists — offer to upgrade role
        print(f"User '{username}' already exists. Upgrading to admin role...")
        users = _load_users()
        users[username.lower()]["role"] = "admin"
        _save_users(users)
        print(f"✅ '{username}' is now an admin.")
    else:
        print(f"✅ Admin account '{username}' created successfully.")

    print("\n✅ Admin setup complete! You can now log into the application.")
    print("Authentication uses auto-managed JWT secrets stored in backend/data/.jwt_secret (no manual environment variable setup required).")

if __name__ == "__main__":
    main()
