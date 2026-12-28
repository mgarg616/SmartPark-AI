import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3, Clock, Layers, AlertCircle, RefreshCw } from 'lucide-react';
import { api } from '../services/api';

export default function AvailabilityGraph({ coordinates, radius, vehicleType }) {
  const [selectedHour, setSelectedHour] = useState(14);
  const [filterType, setFilterType] = useState('ALL');
  const [graphData, setGraphData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchGraphData = useCallback(async (h) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.getAvailabilityGraph({
        latitude: coordinates.lat,
        longitude: coordinates.lon,
        radius: radius,
        hour: h,
        vehicle_type: vehicleType
      });
      setGraphData(res);
    } catch (err) {
      console.error('Failed to load availability graph:', err);
      setError(err.message || 'Failed to load availability graph.');
    } finally {
      setIsLoading(false);
    }
  }, [coordinates.lat, coordinates.lon, radius, vehicleType]);

  useEffect(() => {
    let cancelled = false;
    async function loadGraph() {
      setIsLoading(true);
      try {
        const res = await api.getAvailabilityGraph({
          latitude: coordinates.lat,
          longitude: coordinates.lon,
          radius: radius,
          hour: selectedHour,
          vehicle_type: vehicleType
        });
        if (!cancelled) {
          setGraphData(res);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load availability graph:', err);
          setError(err.message || 'Failed to load availability graph.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    loadGraph();
    return () => {
      cancelled = true;
    };
  }, [coordinates.lat, coordinates.lon, radius, selectedHour, vehicleType]);

  const handleHourChange = (newHour) => {
    setSelectedHour(newHour);
  };

  const facilities = graphData?.facilities || [];
  const filteredFacilities = facilities.filter((f) => {
    if (filterType === 'ALL') return true;
    return (f.parking_type || '').toLowerCase().includes(filterType.toLowerCase());
  });

  const diurnal = graphData?.diurnal_curve || [];
  const summary = graphData?.summary || {};

  return (
    <div className="availability-graph-card" style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-color)',
      borderRadius: '12px',
      padding: '1.25rem',
      marginBottom: '1.5rem',
      boxShadow: '0 4px 16px rgba(0,0,0,0.3)'
    }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BarChart3 size={20} color="var(--accent-cyan)" />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
              Interactive Parking Availability by Location
            </h3>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
            Multi-facility availability, capacity breakdown & hourly demand projections based on trained ML models
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            onClick={() => fetchGraphData(selectedHour)}
            disabled={isLoading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.4rem 0.75rem',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              color: 'var(--text-main)',
              fontSize: '0.8rem',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Arrival Time Slider Bar */}
      <div style={{
        background: 'var(--bg-subtle)',
        padding: '0.85rem 1rem',
        borderRadius: '8px',
        border: '1px solid var(--border-color)',
        marginBottom: '1.25rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Clock size={16} color="var(--accent-blue)" />
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>Target Arrival Time:</span>
            <span style={{
              fontSize: '0.85rem',
              fontWeight: 800,
              color: 'var(--accent-cyan)',
              background: 'rgba(2,132,199,0.12)',
              padding: '2px 8px',
              borderRadius: '4px'
            }}>
              {String(selectedHour).padStart(2, '0')}:00 {selectedHour >= 12 ? 'PM' : 'AM'}
            </span>
            {[8, 9, 10, 17, 18, 19, 20].includes(selectedHour) && (
              <span style={{ fontSize: '0.72rem', color: '#f59e0b', background: 'rgba(245,158,11,0.15)', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                ⚡ Peak Commute Window
              </span>
            )}
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Adjust to view expected spaces at arrival
          </span>
        </div>

        <input
          type="range"
          min="0"
          max="23"
          step="1"
          value={selectedHour}
          onChange={(e) => handleHourChange(parseInt(e.target.value))}
          style={{ width: '100%', accentColor: 'var(--accent-blue)', cursor: 'pointer' }}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
          <span>12 AM (Midnight)</span>
          <span>06 AM (Dawn)</span>
          <span>12 PM (Noon)</span>
          <span>06 PM (Evening Peak)</span>
          <span>11 PM (Late Night)</span>
        </div>
      </div>

      {/* Summary KPI Badges */}
      {error && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.65rem 0.85rem',
          marginBottom: '1rem',
          borderRadius: '8px',
          background: 'rgba(244,63,94,0.12)',
          border: '1px solid rgba(244,63,94,0.3)',
          color: '#fb7185',
          fontSize: '0.8rem'
        }}>
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: '0.75rem',
        marginBottom: '1.25rem'
      }}>
        <div style={{ background: 'var(--bg-subtle)', padding: '0.65rem 0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Facilities Evaluated</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>{summary.total_facilities || 0}</div>
          <div style={{ fontSize: '0.68rem', color: 'var(--accent-cyan)' }}>{summary.monitored_count || 0} Monitored with ML</div>
        </div>

        <div style={{ background: 'var(--bg-subtle)', padding: '0.65rem 0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Area Bays</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>{(summary.total_capacity || 0).toLocaleString()}</div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Within {(radius / 1000).toFixed(1)} km radius</div>
        </div>

        <div style={{ background: 'var(--bg-subtle)', padding: '0.65rem 0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Expected Free Spaces</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-emerald)' }}>{(summary.total_available || 0).toLocaleString()}</div>
          <div style={{ fontSize: '0.68rem', color: 'var(--accent-emerald)' }}>At {selectedHour}:00 arrival</div>
        </div>

        <div style={{ background: 'var(--bg-subtle)', padding: '0.65rem 0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Projected Area Occupancy</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: (summary.average_occupancy_rate || 0) > 0.7 ? 'var(--accent-rose)' : 'var(--accent-blue)' }}>
            {Math.round((summary.average_occupancy_rate || 0) * 100)}%
          </div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Aggregate average</div>
        </div>
      </div>

      {/* Facility Type Filter */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem', fontSize: '0.78rem' }}>
        <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
          <Layers size={13} /> Filter:
        </span>
        {['ALL', 'mall', 'office', 'metro', 'surface', 'market', 'hospital', 'station'].map((t) => (
          <button
            key={t}
            onClick={() => setFilterType(t)}
            style={{
              padding: '0.2rem 0.55rem',
              borderRadius: '4px',
              border: 'none',
              background: filterType === t ? 'var(--accent-blue)' : 'var(--bg-subtle)',
              color: filterType === t ? '#fff' : 'var(--text-muted)',
              cursor: 'pointer',
              fontWeight: 600,
              textTransform: 'capitalize'
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Comparative Facility Breakdown Bars */}
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
            Facility Availability Comparison (At {selectedHour}:00)
          </span>
          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '10px', height: '10px', background: 'var(--accent-emerald)', borderRadius: '2px', display: 'inline-block' }}></span>
              Available Spaces
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '10px', height: '10px', background: 'var(--accent-rose)', borderRadius: '2px', display: 'inline-block' }}></span>
              Occupied Spaces
            </span>
          </div>
        </div>

        {isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Computing location-specific model predictions...
          </div>
        ) : filteredFacilities.length === 0 ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            No facilities matching the selected filter in view.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {filteredFacilities.map((fac) => {
              const occPct = Math.round(fac.occupancy_rate * 100);
              const availPct = Math.max(0, 100 - occPct);

              return (
                <div key={fac.id} style={{
                  background: 'var(--bg-subtle)',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  border: '1px solid var(--border-color)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--text-main)' }}>{fac.parking_name}</strong>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.15rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        <span style={{ textTransform: 'capitalize' }}>• {fac.parking_type}</span>
                        <span>• ₹{fac.hourly_rate}/hr</span>
                        {fac.metro_station_nearby && (
                          <span style={{ color: '#06b6d4', fontWeight: 600 }}>
                            🚇 Near {fac.metro_station_nearby}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span style={{
                        fontSize: '0.7rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontWeight: 700,
                        background: fac.is_monitored ? 'rgba(59,130,246,0.15)' : 'rgba(100,116,139,0.15)',
                        color: fac.is_monitored ? '#38bdf8' : '#94a3b8'
                      }}>
                        {fac.is_monitored ? 'ML Monitored' : 'OSM Baseline'}
                      </span>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, marginTop: '0.2rem' }}>
                        <span style={{ color: '#10b981' }}>{fac.available_spaces} free</span> / {fac.total_spaces} total ({occPct}% occupied)
                      </div>
                    </div>
                  </div>

                  {/* Horizontal Stacked Bar */}
                  <div style={{
                    width: '100%',
                    height: '14px',
                    background: 'rgba(255,255,255,0.06)',
                    borderRadius: '7px',
                    overflow: 'hidden',
                    display: 'flex'
                  }}>
                    <div
                      style={{
                        width: `${occPct}%`,
                        background: occPct > 75
                          ? 'linear-gradient(90deg, #f59e0b, #f43f5e)'
                          : 'linear-gradient(90deg, #3b82f6, #06b6d4)',
                        transition: 'width 0.4s ease'
                      }}
                      title={`Occupied: ${fac.occupied_spaces} (${occPct}%)`}
                    />
                    <div
                      style={{
                        width: `${availPct}%`,
                        background: '#10b981',
                        transition: 'width 0.4s ease'
                      }}
                      title={`Available: ${fac.available_spaces} (${availPct}%)`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 24-Hour Diurnal Curve Forecast */}
      <div style={{
        background: 'var(--bg-subtle)',
        borderRadius: '8px',
        padding: '1rem',
        border: '1px solid var(--border-color)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <div>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
              24-Hour Diurnal Occupancy Profile Forecast
            </span>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Projected demand pattern throughout day (highlighted pointer indicates selected arrival hour {selectedHour}:00)
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '110px', paddingTop: '10px' }}>
          {diurnal.map((item) => {
            const heightPct = Math.round(item.occupancy_rate * 100);
            const isSelected = item.hour === selectedHour;
            const isPeak = item.is_peak;

            return (
              <div
                key={item.hour}
                onClick={() => handleHourChange(item.hour)}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  height: '100%',
                  justifyContent: 'flex-end',
                  cursor: 'pointer'
                }}
                title={`Hour ${item.hour}:00 - Projected Occupancy: ${Math.round(item.occupancy_rate * 100)}%`}
              >
                {isSelected && (
                  <span style={{ fontSize: '0.62rem', color: '#38bdf8', fontWeight: 800, marginBottom: '2px' }}>
                    ▼
                  </span>
                )}
                <div
                  style={{
                    width: '100%',
                    height: `${Math.max(8, heightPct)}%`,
                    background: isSelected
                      ? '#38bdf8'
                      : isPeak
                      ? 'linear-gradient(to top, #f59e0b, #ef4444)'
                      : 'linear-gradient(to top, #3b82f6, #06b6d4)',
                    borderRadius: '3px 3px 0 0',
                    boxShadow: isSelected ? '0 0 8px rgba(56,189,248,0.8)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                />
                <span style={{
                  fontSize: '0.62rem',
                  color: isSelected ? '#38bdf8' : 'var(--text-muted)',
                  fontWeight: isSelected ? 800 : 400,
                  marginTop: '3px'
                }}>
                  {item.hour}
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          <span>🌙 00:00 (Night Calm)</span>
          <span style={{ color: '#f59e0b' }}>🔥 Orange = Commute & Commercial Rush</span>
          <span>🌙 23:00 (Late Night)</span>
        </div>
      </div>

      {/* Transparent Disclaimer */}
      <div style={{
        marginTop: '1rem',
        fontSize: '0.72rem',
        color: 'var(--text-muted)',
        display: 'flex',
        alignItems: 'center',
        gap: '0.4rem',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        paddingTop: '0.75rem'
      }}>
        <AlertCircle size={13} color="#94a3b8" />
        <span>
          <strong>Transparency Notice:</strong> Monitored facility occupancy is computed via the trained Scikit-Learn Gradient Boosting Regressor (R² 0.8728) from the approved baseline dataset. Unmonitored OpenStreetMap lots display regional municipal benchmarks. No live sensor hardware is claimed.
        </span>
      </div>
    </div>
  );
}
