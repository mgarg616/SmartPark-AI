import React from 'react';
import { Compass, BarChart3, RefreshCw, User, LogOut, Sun, Moon } from 'lucide-react';

export default function Navbar({
  activeTab,
  setActiveTab,
  backendStatus,
  onRefresh,
  authUser,
  onOpenLogin,
  onLogout,
  theme,
  onToggleTheme
}) {
  const isOnline = backendStatus?.status === 'healthy' || backendStatus?.status === 'online';

  return (
    <header className="navbar">
      <div className="navbar-left">
        <div className="brand" onClick={() => setActiveTab('driver')} style={{ cursor: 'pointer' }}>
          <Compass size={24} color="var(--accent-blue)" />
          <span className="brand-title">SmartPark AI</span>
          <span className="brand-badge">2.0</span>
        </div>

        <nav className="nav-tabs">
          <button
            type="button"
            className={`nav-tab-btn ${activeTab === 'driver' ? 'active' : ''}`}
            onClick={() => setActiveTab('driver')}
          >
            <Compass size={16} />
            <span>Driver Dashboard</span>
          </button>
          <button
            type="button"
            className={`nav-tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
            onClick={() => setActiveTab('admin')}
          >
            <BarChart3 size={16} />
            <span>Admin & ML Registry</span>
          </button>
        </nav>
      </div>

      <div className="navbar-right">
        {/* Theme Toggle */}
        <button
          type="button"
          className="btn-theme-toggle"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* Refresh Button */}
        <button
          type="button"
          className="btn-refresh"
          onClick={onRefresh}
          title="Refresh parking availability & recommendations"
        >
          <RefreshCw size={14} />
          <span className="btn-refresh-text">Refresh</span>
        </button>

        {/* Backend Status Pill */}
        <div className="backend-pill" title={isOnline ? 'FastAPI backend and Scikit-Learn models connected' : 'Backend is unreachable'}>
          <div className={`pill-dot ${isOnline ? 'dot-online' : 'dot-offline'}`} />
          <span>{isOnline ? 'Active' : 'Offline'}</span>
        </div>

        {/* Auth Section */}
        {authUser ? (
          <div className="user-profile-pill">
            <div className="user-avatar">
              <User size={14} />
            </div>
            <div className="user-info-text">
              <span className="user-name">{authUser.username}</span>
              <span className={`user-role-badge ${authUser.role === 'admin' ? 'role-admin' : 'role-user'}`}>
                {authUser.role}
              </span>
            </div>
            <button
              type="button"
              className="btn-logout"
              onClick={onLogout}
              title="Sign Out"
            >
              <LogOut size={14} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn-login"
            onClick={onOpenLogin}
          >
            <User size={14} />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
}
