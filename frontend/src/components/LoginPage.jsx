import React, { useState, useEffect } from 'react';
import {
  Lock, Mail, User, Eye, EyeOff, Shield, ArrowLeft,
  Loader2, AlertCircle, CheckCircle2, KeyRound, ShieldAlert, UserPlus
} from 'lucide-react';
import { api } from '../services/api';

export default function LoginPage({ onLoginSuccess, onBackToDriver }) {
  // Modes: 'login' | 'register' | 'forgot' | 'reset' | 'setup-admin'
  const [mode, setMode] = useState('login');
  const [hasAdmin, setHasAdmin] = useState(true);

  // Form states
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Status states
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    // Check if an administrator account already exists
    let isMounted = true;
    api.hasAdmin().then((exists) => {
      if (isMounted) {
        setHasAdmin(exists);
        if (!exists) {
          // If no admin exists in the entire system, suggest setup
          setMode('setup-admin');
        }
      }
    });
    return () => { isMounted = false; };
  }, []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanUser = username.trim();
    if (!cleanUser) {
      setErrorMsg('Please enter your username or email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.login(cleanUser, password);
      if (res && res.access_token) {
        localStorage.setItem('smartpark_token', res.access_token);
        localStorage.setItem('smartpark_user', JSON.stringify({
          username: res.username,
          role: res.role
        }));
        setSuccessMsg(`Welcome back, ${res.username} (${res.role === 'admin' ? 'Administrator' : 'Driver'})!`);
        setTimeout(() => {
          onLoginSuccess({
            username: res.username,
            role: res.role,
            access_token: res.access_token
          });
        }, 400);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Incorrect username/email or password.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanUser = username.trim();
    const cleanEmail = email.trim();

    if (cleanUser.length < 3) {
      setErrorMsg('Username must be at least 3 characters.');
      return;
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.register(cleanUser, cleanEmail, password);
      setSuccessMsg('Driver account created successfully! Signing you in...');
      if (res && res.access_token) {
        localStorage.setItem('smartpark_token', res.access_token);
        localStorage.setItem('smartpark_user', JSON.stringify({
          username: res.username,
          role: res.role
        }));
        setTimeout(() => {
          onLoginSuccess({
            username: res.username,
            role: res.role,
            access_token: res.access_token
          });
        }, 500);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed. Username or email may already be in use.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSetupAdminSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanUser = username.trim();
    const cleanEmail = email.trim();

    if (cleanUser.length < 3) {
      setErrorMsg('Admin username must be at least 3 characters.');
      return;
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setErrorMsg('Please enter a valid administrator email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Admin password must be at least 8 characters long for security.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.setupAdmin(cleanUser, cleanEmail, password);
      setHasAdmin(true);
      setSuccessMsg('Administrator account initialized successfully! Logging you in...');
      if (res && res.access_token) {
        localStorage.setItem('smartpark_token', res.access_token);
        localStorage.setItem('smartpark_user', JSON.stringify({
          username: res.username,
          role: 'admin'
        }));
        setTimeout(() => {
          onLoginSuccess({
            username: res.username,
            role: 'admin',
            access_token: res.access_token
          });
        }, 500);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to setup admin account.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanIdent = username.trim() || email.trim();
    if (!cleanIdent) {
      setErrorMsg('Please provide your username or email address.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.forgotPassword(cleanIdent);
      setSuccessMsg(res.message);
      if (res.reset_token) {
        setResetToken(res.reset_token);
        // Transition to reset form automatically with token prefilled
        setTimeout(() => {
          setMode('reset');
        }, 1200);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Password reset request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!resetToken.trim()) {
      setErrorMsg('Please provide a valid reset token.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.resetPassword(resetToken.trim(), password);
      setSuccessMsg(res.message || 'Password reset successfully! Please sign in with your new password.');
      setPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setMode('login');
      }, 1500);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to reset password. Token may have expired.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-modal-overlay">
      <div className="login-card">
        <button
          type="button"
          className="btn-back-link"
          onClick={onBackToDriver}
        >
          <ArrowLeft size={16} />
          <span>Back to Driver Dashboard</span>
        </button>

        <div className="login-header">
          <div className="login-icon-badge" style={{
            background: mode === 'setup-admin' ? 'rgba(217, 119, 6, 0.15)' : 'rgba(37, 99, 235, 0.12)'
          }}>
            {mode === 'setup-admin' ? (
              <ShieldAlert size={24} color="var(--accent-amber)" />
            ) : mode === 'forgot' || mode === 'reset' ? (
              <KeyRound size={24} color="var(--accent-blue)" />
            ) : mode === 'register' ? (
              <UserPlus size={24} color="var(--accent-blue)" />
            ) : (
              <Shield size={24} color="var(--accent-blue)" />
            )}
          </div>
          <h2>
            {mode === 'setup-admin' && 'Initialize Administrator'}
            {mode === 'register' && 'Create Driver Account'}
            {mode === 'forgot' && 'Reset Your Password'}
            {mode === 'reset' && 'Set New Password'}
            {mode === 'login' && 'SmartPark AI Sign In'}
          </h2>
          <p>
            {mode === 'setup-admin' && 'No administrator configured yet. Create the initial admin account below (no manual terminal setup required).'}
            {mode === 'register' && 'Register as a Driver to search locations, get live AI recommendations, and view availability.'}
            {mode === 'forgot' && 'Enter your username or email address. A one-time reset token will be generated.'}
            {mode === 'reset' && 'Enter your reset token and new password to restore access to your account.'}
            {mode === 'login' && 'Sign in as a Driver or Administrator using your username or email and password.'}
          </p>
        </div>

        {errorMsg && (
          <div className="alert-banner error">
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="alert-banner info">
            <CheckCircle2 size={16} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* ── MODE: LOGIN ──────────────────────────────────────────────── */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="login-form">
            <div className="form-group">
              <label>Username or Email Address</label>
              <div className="input-with-icon">
                <User size={16} className="input-icon" />
                <input
                  type="text"
                  placeholder="e.g. driver or name@example.com"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label>Password</label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setErrorMsg(null); setSuccessMsg(null); }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent-blue)',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  Forgot Password?
                </button>
              </div>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="btn-eye-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn-submit-login" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>
        )}

        {/* ── MODE: REGISTER ───────────────────────────────────────────── */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="login-form">
            <div className="form-group">
              <label>Username</label>
              <div className="input-with-icon">
                <User size={16} className="input-icon" />
                <input
                  type="text"
                  placeholder="Choose a username (min. 3 chars)"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon" />
                <input
                  type="email"
                  placeholder="e.g. user@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Password (Min. 8 characters)</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Choose a strong password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="btn-eye-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Confirm Password</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-submit-login" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Creating Driver Account...</span>
                </>
              ) : (
                <span>Register Driver Account</span>
              )}
            </button>
          </form>
        )}

        {/* ── MODE: SETUP ADMIN (FIRST-RUN) ────────────────────────────── */}
        {mode === 'setup-admin' && (
          <form onSubmit={handleSetupAdminSubmit} className="login-form">
            <div style={{
              background: 'rgba(217,119,6,0.1)',
              border: '1px solid rgba(217,119,6,0.3)',
              borderRadius: '8px',
              padding: '0.65rem 0.85rem',
              marginBottom: '0.5rem',
              fontSize: '0.8rem',
              color: 'var(--text-main)'
            }}>
              <strong>Initial Admin Account:</strong> This setup initializes the first system administrator. Once created, only admins can view ML model registry, dataset health, and administrative controls.
            </div>

            <div className="form-group">
              <label>Admin Username</label>
              <div className="input-with-icon">
                <User size={16} className="input-icon" />
                <input
                  type="text"
                  placeholder="e.g. admin or site_admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Admin Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon" />
                <input
                  type="email"
                  placeholder="e.g. admin@smartpark.ai"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Admin Password (Min. 8 characters)</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Choose admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn-eye-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Confirm Admin Password</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-submit-login" disabled={isLoading} style={{ background: 'var(--accent-amber)' }}>
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Setting Up Administrator...</span>
                </>
              ) : (
                <span>Initialize Administrator</span>
              )}
            </button>
          </form>
        )}

        {/* ── MODE: FORGOT PASSWORD ────────────────────────────────────── */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgotPasswordSubmit} className="login-form">
            <div className="form-group">
              <label>Account Username or Email</label>
              <div className="input-with-icon">
                <User size={16} className="input-icon" />
                <input
                  type="text"
                  placeholder="Enter your registered username or email"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-submit-login" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Generating Reset Token...</span>
                </>
              ) : (
                <span>Generate Password Reset Token</span>
              )}
            </button>
          </form>
        )}

        {/* ── MODE: RESET PASSWORD ─────────────────────────────────────── */}
        {mode === 'reset' && (
          <form onSubmit={handleResetPasswordSubmit} className="login-form">
            <div className="form-group">
              <label>Password Reset Token</label>
              <div className="input-with-icon">
                <KeyRound size={16} className="input-icon" />
                <input
                  type="text"
                  placeholder="Paste your 32-character reset token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>New Password (Min. 8 characters)</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter new password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn-eye-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Confirm New Password</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-submit-login" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <span>Set New Password</span>
              )}
            </button>
          </form>
        )}

        {/* ── FOOTER SWITCH LINKS ──────────────────────────────────────── */}
        <div className="login-footer-switch" style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'center' }}>
          {mode === 'login' && (
            <>
              <div>
                <span>Need a Driver account? </span>
                <button
                  type="button"
                  className="btn-switch-mode"
                  onClick={() => { setMode('register'); setErrorMsg(null); setSuccessMsg(null); }}
                >
                  Register Now
                </button>
              </div>
              {!hasAdmin && (
                <div>
                  <span style={{ color: 'var(--accent-amber)', fontSize: '0.78rem' }}>First run? </span>
                  <button
                    type="button"
                    className="btn-switch-mode"
                    onClick={() => { setMode('setup-admin'); setErrorMsg(null); setSuccessMsg(null); }}
                  >
                    Initialize First Admin
                  </button>
                </div>
              )}
            </>
          )}

          {mode !== 'login' && (
            <div>
              <span>Back to </span>
              <button
                type="button"
                className="btn-switch-mode"
                onClick={() => { setMode('login'); setErrorMsg(null); setSuccessMsg(null); }}
              >
                Sign In
              </button>
            </div>
          )}
        </div>

        <div className="login-security-notice">
          <Shield size={13} />
          <span>Driver role has access to driver features only. Administrator role is strictly enforced by backend token verification. Passwords are protected by bcrypt hashes.</span>
        </div>
      </div>
    </div>
  );
}
