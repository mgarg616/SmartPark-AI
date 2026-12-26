import React, { useState } from 'react';
import {
  Sparkles, Navigation, ExternalLink, SlidersHorizontal, Info, Clock
} from 'lucide-react';

export default function ParkingList({
  places,
  selectedPlace,
  onSelectPlace,
  onOpenPrediction,
  onOpenForecast,
  sortBy,
  setSortBy,
  selectedVehicle,
  isLoading
}) {
  const [filterType, setFilterType] = useState('ALL');
  const [showOnlyMonitored, setShowOnlyMonitored] = useState(false);
  const [expandedSuitabilityId, setExpandedSuitabilityId] = useState(null);

  // Filter places
  const filteredPlaces = places.filter((p) => {
    if (showOnlyMonitored && !p.verified && p.data_state !== 'ml_prediction') {
      return false;
    }
    if (filterType !== 'ALL') {
      return (p.parking_type || '').toLowerCase().includes(filterType.toLowerCase());
    }
    return true;
  });

  const toggleExpand = (id, e) => {
    e.stopPropagation();
    setExpandedSuitabilityId(expandedSuitabilityId === id ? null : id);
  };

  return (
    <div className="list-card">
      <div className="list-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Sparkles size={18} color="#06b6d4" />
          <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Nearby Parking Results</h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            ({filteredPlaces.length} of {places.length})
          </span>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div className="sort-select-group">
            <SlidersHorizontal size={14} />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="styled-select"
            >
              <option value="smart_score">Sort: Smart Score</option>
              <option value="distance">Sort: Distance</option>
              <option value="availability">Sort: Availability</option>
              <option value="price">Sort: Price</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filter Row */}
      <div style={{ padding: '0.5rem 1rem', background: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.8rem' }}>
        <span style={{ color: 'var(--text-muted)' }}>Type:</span>
        {['ALL', 'surface', 'mall', 'metro', 'office', 'station'].map((t) => (
          <button
            key={t}
            onClick={() => setFilterType(t)}
            style={{
              padding: '0.2rem 0.5rem',
              borderRadius: '4px',
              border: 'none',
              background: filterType === t ? 'var(--accent-blue)' : 'rgba(255,255,255,0.06)',
              color: filterType === t ? '#fff' : 'var(--text-muted)',
              cursor: 'pointer',
              fontWeight: 600,
              textTransform: 'capitalize'
            }}
          >
            {t}
          </button>
        ))}

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: 'auto', cursor: 'pointer', color: 'var(--text-muted)' }}>
          <input
            type="checkbox"
            checked={showOnlyMonitored}
            onChange={(e) => setShowOnlyMonitored(e.target.checked)}
            style={{ accentColor: 'var(--accent-blue)' }}
          />
          <span>Monitored Only</span>
        </label>
      </div>

      {/* List Container */}
      <div className="list-scroll-area">
        {isLoading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <p>Scanning geospatial map data and calculating predictions...</p>
          </div>
        ) : filteredPlaces.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Info size={32} style={{ margin: '0 auto 0.75rem auto', color: 'var(--text-muted)' }} />
            <h3 style={{ fontSize: '1rem', color: 'var(--text-main)', marginBottom: '0.5rem' }}>No Parking Facilities Found</h3>
            <p style={{ fontSize: '0.85rem', maxWidth: '360px', margin: '0 auto' }}>
              No facilities matched your current search radius or filters. Try expanding the search radius slider or clearing the monitored filter.
            </p>
          </div>
        ) : (
          filteredPlaces.map((place) => {
            const isSelected = selectedPlace && selectedPlace.id === place.id;
            const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`;
            const isSuitExpanded = expandedSuitabilityId === place.id;

            return (
              <div
                key={place.id}
                className={`place-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectPlace(place)}
              >
                <div className="place-top-row">
                  <div>
                    <h3 className="place-title">{place.name}</h3>
                    <div className="place-meta-row" style={{ marginTop: '0.25rem' }}>
                      <span className="meta-item" style={{ fontWeight: 600 }}>
                        <Navigation size={13} color="#3b82f6" />
                        {(place.distance_meters / 1000).toFixed(1)} km away (~{place.drive_time_minutes || Math.max(1, Math.round(place.distance_meters / 400))} min drive)
                      </span>
                      <span className="meta-item" style={{ textTransform: 'capitalize' }}>
                        • {place.parking_type}
                      </span>
                      {place.total_spaces && (
                        <span className="meta-item">
                          • {place.total_spaces} Total Bays
                        </span>
                      )}
                      {place.price_breakdown ? (
                        <span className="meta-item" style={{ color: place.price_breakdown.is_verified_rate ? 'var(--accent-emerald)' : 'var(--text-main)', fontWeight: 600 }}>
                          • ₹{place.price_breakdown.hourly_rate}/hr ({place.price_breakdown.is_verified_rate ? 'Verified Rate' : 'Estimated Demo'})
                        </span>
                      ) : place.price_per_hour !== null && place.price_per_hour !== undefined ? (
                        <span className="meta-item">• ₹{place.price_per_hour}/hr</span>
                      ) : (
                        <span className="meta-item">• Fee: {place.fee}</span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.35rem' }}>
                    {place.smart_score !== null && place.smart_score !== undefined && (
                      <div className="smart-score-pill">
                        <Sparkles size={13} />
                        <span>{place.smart_score.toFixed(1)}</span>
                      </div>
                    )}
                    <span className={`badge-state ${place.data_state}`}>
                      {place.data_state === 'ml_prediction' ? 'ML Forecast' : place.data_state.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                {/* Verified Metro Proximity Pill */}
                {place.metro_info && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.75rem',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '6px',
                    background: place.metro_info.has_metro_nearby
                      ? 'rgba(6,182,212,0.12)'
                      : place.metro_info.is_coverage_available
                      ? 'rgba(255,255,255,0.04)'
                      : 'rgba(244,63,94,0.08)',
                    color: place.metro_info.has_metro_nearby
                      ? '#06b6d4'
                      : place.metro_info.is_coverage_available
                      ? 'var(--text-muted)'
                      : '#fda4af',
                    border: '1px solid rgba(255,255,255,0.06)'
                  }}>
                    <span>🚇</span>
                    <strong style={{ fontWeight: 600 }}>
                      {place.metro_info.has_metro_nearby
                        ? `Metro Near Parking: ${place.metro_info.station_name} (${Math.round(place.metro_info.distance_meters)}m walk • ~${place.metro_info.walking_time_minutes} min)`
                        : place.metro_info.status_message}
                    </strong>
                  </div>
                )}

                {/* Transparent Price Breakdown Pill */}
                {place.price_breakdown && (
                  <div style={{
                    fontSize: '0.74rem',
                    padding: '0.4rem 0.65rem',
                    borderRadius: '6px',
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.35rem'
                  }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Tariff (INR): </span>
                      <strong style={{ color: 'var(--text-main)' }}>₹{place.price_breakdown.hourly_rate}/hr</strong>
                      <span style={{ color: 'var(--text-muted)', marginLeft: '0.35rem' }}>
                        (~₹{place.price_breakdown.estimated_total} for {place.price_breakdown.duration_hours}h)
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{
                        fontSize: '0.68rem',
                        padding: '1px 5px',
                        borderRadius: '3px',
                        fontWeight: 700,
                        background: place.price_breakdown.is_verified_rate ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)',
                        color: place.price_breakdown.is_verified_rate ? '#10b981' : '#f59e0b'
                      }}>
                        {place.price_breakdown.is_verified_rate ? 'Official Municipal/Operator' : 'Estimated Demo Benchmark'}
                      </span>
                      {place.price_breakdown.source_url && (
                        <a
                          href={place.price_breakdown.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: 'var(--accent-blue)', textDecoration: 'none', fontSize: '0.7rem' }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          Source
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Occupancy Indicator if available */}
                {place.occupancy_rate !== null && place.occupancy_rate !== undefined ? (
                  <div style={{ background: 'rgba(59,130,246,0.08)', borderRadius: '6px', padding: '0.5rem 0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontSize: '0.82rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Occupancy Rate: </span>
                      <strong>{Math.round(place.occupancy_rate * 100)}%</strong>
                      {place.available_spaces !== null && (
                        <span style={{ marginLeft: '0.5rem', color: '#10b981', fontWeight: 600 }}>
                          (~{place.available_spaces} spaces free)
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--accent-blue)', fontWeight: 700 }}>
                      MODEL ESTIMATE
                    </span>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    Live occupancy sensors not connected. Physical existence verified on OpenStreetMap.
                  </div>
                )}

                {/* Security Risk Rating Pill with Explicit Disclaimer */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '6px',
                  background: 'var(--bg-primary)',
                  fontSize: '0.75rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Security Assessment:</span>
                    <strong style={{
                      color: place.security_risk === 'High' ? '#f43f5e' : place.security_risk === 'Medium' ? '#f59e0b' : '#10b981'
                    }}>
                      {place.security_risk || 'Low'} Risk
                    </strong>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      (Score: {place.security_score || 70}/100)
                    </span>
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    Model Estimate
                  </span>
                </div>

                {/* Vehicle Suitability Section */}
                <div className="vehicle-suitability-box">
                  <div className="suitability-header">
                    <span>{selectedVehicle} Suitability:</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span
                        className={`suitability-badge ${
                          place.suitability_score >= 80
                            ? 'suit-suitable'
                            : place.suitability_score >= 50
                            ? 'suit-unverified'
                            : 'suit-unsuitable'
                        }`}
                      >
                        {place.suitability_score >= 80 ? 'Compatible' : place.suitability_score >= 50 ? 'Conditional' : 'Restricted'}
                      </span>
                      <button
                        onClick={(e) => toggleExpand(place.id, e)}
                        style={{ background: 'none', border: 'none', color: 'var(--accent-blue)', fontSize: '0.75rem', cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        {isSuitExpanded ? 'Hide' : 'Details'}
                      </button>
                    </div>
                  </div>

                  {isSuitExpanded && place.suitability_reasons && place.suitability_reasons.length > 0 && (
                    <ul className="suitability-reasons" style={{ marginTop: '0.4rem' }}>
                      {place.suitability_reasons.map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Actions */}
                <div className="card-actions-row">
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-card-action"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ExternalLink size={13} />
                    Directions
                  </a>

                  <button
                    className="btn-card-action primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenForecast(place);
                    }}
                  >
                    <Clock size={13} />
                    What-If Forecast
                  </button>

                  <button
                    className="btn-card-action"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPrediction(place);
                    }}
                  >
                    <Sparkles size={13} />
                    Simulate
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
