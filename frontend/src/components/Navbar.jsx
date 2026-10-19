import React from 'react';
import { Compass, BarChart3, RefreshCw } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, backendStatus, onRefresh }) {
  const isOnline = backendStatus?.status === 'healthy' || backendStatus?.status === 'online';

  return (
    <header className="navbar">
      <div className="brand">
        <Compass className="text-blue-500" size={26} color="#3b82f6" />
        <span>SmartPark AI</span>
        <span className="brand-badge">2.0</span>
      </div>

      <div className="nav-tabs">
        <button
          className={`nav-tab-btn ${activeTab === 'driver' ? 'active' : ''}`}
          onClick={() => setActiveTab('driver')}
        >
          <Compass size={17} />
          Driver Dashboard
        </button>
        <button
          className={`nav-tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
          onClick={() => setActiveTab('admin')}
        >
          <BarChart3 size={17} />
          Admin & ML Registry
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button
          className="btn-secondary"
          onClick={onRefresh}
          style={{ padding: '0.4rem 0.75rem', borderRadius: '6px', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          title="Refresh parking places & predictions"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
        <div className="backend-pill">
          <div className={`pill-dot ${isOnline ? 'dot-online' : 'dot-offline'}`} />
          <span>{isOnline ? 'FastAPI & ML Active' : 'Offline'}</span>
        </div>
      </div>
    </header>
  );
}
