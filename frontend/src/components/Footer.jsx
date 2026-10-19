import React from 'react';
import { ShieldCheck, Info } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="footer">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <ShieldCheck size={16} color="#10b981" />
        <span>SmartPark AI • Version 2.0.0 (Production Candidate)</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#94a3b8' }}>
        <Info size={14} />
        <span>
          Occupancy is an ML forecast based on official historical training unless a live sensor provider is connected.
          Map data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" style={{ color: '#3b82f6', textDecoration: 'none' }}>OpenStreetMap contributors</a>.
        </span>
      </div>
    </footer>
  );
}
