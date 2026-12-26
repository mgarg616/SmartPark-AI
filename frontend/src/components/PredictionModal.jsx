import React, { useState, useEffect } from 'react';
import { X, Sparkles, Clock, Loader2 } from 'lucide-react';
import { api } from '../services/api';

export default function PredictionModal({
  isOpen,
  onClose,
  initialPlace,
  mode = 'forecast' // 'forecast' | 'simulation'
}) {
  const [activeTab, setActiveTab] = useState(mode);
  const [forecastData, setForecastData] = useState(null);
  const [isForecastLoading, setIsForecastLoading] = useState(false);

  // Simulation form state
  const [simHour, setSimHour] = useState(14);
  const [simDay, setSimDay] = useState(2);
  const [simWeather, setSimWeather] = useState('Clear');
  const [simEvent, setSimEvent] = useState(0);
  const [simTemp, setSimTemp] = useState(29);
  const [simResult, setSimResult] = useState(null);
  const [isSimLoading, setIsSimLoading] = useState(false);
  const [simError, setSimError] = useState(null);

  useEffect(() => {
    if (!initialPlace || !isOpen) {
      return undefined;
    }

    let cancelled = false;
    async function loadForecast() {
      setIsForecastLoading(true);
      try {
        const res = await api.getForecast(initialPlace.name, simHour);
        if (!cancelled) {
          setForecastData(res);
        }
      } catch (err) {
        console.error('Failed to load forecast:', err);
      } finally {
        if (!cancelled) {
          setIsForecastLoading(false);
        }
      }
    }

    loadForecast();
    return () => {
      cancelled = true;
    };
  }, [initialPlace, isOpen, simHour]);

  const handleRunSimulation = async (e) => {
    e.preventDefault();
    if (!initialPlace) return;
    setIsSimLoading(true);
    setSimError(null);

    try {
      const payload = {
        parking_name: initialPlace.name,
        parking_type: initialPlace.parking_type || 'surface',
        latitude: initialPlace.latitude,
        longitude: initialPlace.longitude,
        total_spaces: initialPlace.total_spaces || 200,
        price_per_hour: initialPlace.price_per_hour || 30.0,
        hour: parseInt(simHour),
        day_of_week: parseInt(simDay),
        weather_condition: simWeather,
        event_nearby: parseInt(simEvent),
        temperature: parseFloat(simTemp),
        security_score: initialPlace.security_score || 75.0
      };

      const result = await api.predictOccupancy(payload);
      setSimResult(result);
    } catch (err) {
      setSimError(err.message || 'Simulation failed.');
    } finally {
      setIsSimLoading(false);
    }
  };

  if (!isOpen || !initialPlace) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">{initialPlace.name}</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Machine Learning Intelligence Engine • Trained on Official Dataset
            </p>
          </div>
          <button className="btn-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Modal Nav Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
          <button
            onClick={() => setActiveTab('forecast')}
            style={{
              flex: 1,
              padding: '0.75rem',
              background: activeTab === 'forecast' ? 'var(--bg-card)' : 'transparent',
              color: activeTab === 'forecast' ? '#fff' : 'var(--text-muted)',
              border: 'none',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              borderBottom: activeTab === 'forecast' ? '2px solid var(--accent-blue)' : 'none'
            }}
          >
            <Clock size={16} />
            What-If Arrival Forecast
          </button>
          <button
            onClick={() => setActiveTab('simulation')}
            style={{
              flex: 1,
              padding: '0.75rem',
              background: activeTab === 'simulation' ? 'var(--bg-card)' : 'transparent',
              color: activeTab === 'simulation' ? '#fff' : 'var(--text-muted)',
              border: 'none',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              borderBottom: activeTab === 'simulation' ? '2px solid var(--accent-blue)' : 'none'
            }}
          >
            <Sparkles size={16} />
            Scenario Simulator
          </button>
        </div>

        <div className="modal-body">
          {activeTab === 'forecast' ? (
            <div>
              <div style={{ marginBottom: '1rem' }}>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Evaluates occupancy across multiple time horizons to answer:
                  <strong style={{ color: 'var(--text-main)' }}> "If I arrive later, will there be parking?"</strong>
                </p>
              </div>

              {isForecastLoading ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem auto' }} />
                  Computing model time projections...
                </div>
              ) : forecastData ? (
                <div>
                  <div className="forecast-grid">
                    {forecastData.forecast_points.map((pt, i) => {
                      const isBest = pt.time_label === forecastData.best_arrival_time;
                      return (
                        <div key={i} className={`forecast-col ${isBest ? 'best' : ''}`}>
                          <span className="forecast-label">{pt.time_label}</span>
                          <span className="forecast-pct">
                            {Math.round(pt.predicted_occupancy_rate * 100)}%
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            ~{pt.predicted_available_spaces} spaces
                          </span>
                          {isBest && (
                            <span style={{ fontSize: '0.65rem', background: '#10b981', color: '#fff', borderRadius: '4px', padding: '1px 4px', fontWeight: 700 }}>
                              BEST CHOICE
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ marginTop: '1.25rem', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '8px', padding: '0.85rem' }}>
                    <div style={{ fontWeight: 700, color: 'var(--accent-emerald)', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                      Smart Recommendation Tip
                    </div>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>
                      {forecastData.recommendation_tip}
                    </p>
                  </div>
                </div>
              ) : (
                <p style={{ color: 'var(--text-muted)' }}>Unable to load forecast data.</p>
              )}
            </div>
          ) : (
            <div>
              <form onSubmit={handleRunSimulation} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                      Target Hour: {simHour}:00
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="23"
                      value={simHour}
                      onChange={(e) => setSimHour(e.target.value)}
                      style={{ width: '100%', accentColor: 'var(--accent-blue)' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                      Day of Week:
                    </label>
                    <select
                      value={simDay}
                      onChange={(e) => setSimDay(e.target.value)}
                      className="styled-select"
                      style={{ width: '100%' }}
                    >
                      <option value="0">Monday</option>
                      <option value="1">Tuesday</option>
                      <option value="2">Wednesday</option>
                      <option value="3">Thursday</option>
                      <option value="4">Friday</option>
                      <option value="5">Saturday (Weekend)</option>
                      <option value="6">Sunday (Weekend)</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                      Weather Condition:
                    </label>
                    <select
                      value={simWeather}
                      onChange={(e) => setSimWeather(e.target.value)}
                      className="styled-select"
                      style={{ width: '100%' }}
                    >
                      <option value="Clear">Clear</option>
                      <option value="Cloudy">Cloudy</option>
                      <option value="Hot">Hot</option>
                      <option value="Rain">Rain</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                      Nearby Major Event:
                    </label>
                    <select
                      value={simEvent}
                      onChange={(e) => setSimEvent(e.target.value)}
                      className="styled-select"
                      style={{ width: '100%' }}
                    >
                      <option value="0">No Nearby Event</option>
                      <option value="1">Concert / Sports / Sale</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                      Temperature: {simTemp}°C
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="45"
                      value={simTemp}
                      onChange={(e) => setSimTemp(parseFloat(e.target.value))}
                      style={{ width: '100%', accentColor: 'var(--accent-blue)' }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="search-btn"
                  style={{ justifyContent: 'center' }}
                  disabled={isSimLoading}
                >
                  {isSimLoading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  Run Neural Model Inference
                </button>
              </form>

              {simError && (
                <div style={{ marginTop: '1rem', color: '#f43f5e', fontSize: '0.82rem' }}>
                  {simError}
                </div>
              )}

              {simResult && (
                <div style={{ marginTop: '1.25rem', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Neural & Ensemble Inference Outputs</span>
                    <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>
                      Confidence: {simResult.confidence}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.6rem', textAlign: 'center' }}>
                    <div style={{ background: 'var(--bg-primary)', padding: '0.65rem', borderRadius: '6px' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Occupancy</div>
                      <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                        {Math.round(simResult.predicted_occupancy_rate * 100)}%
                      </div>
                    </div>
                    <div style={{ background: 'var(--bg-primary)', padding: '0.65rem', borderRadius: '6px' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Free Bays</div>
                      <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#10b981' }}>
                        {simResult.predicted_available_spaces}
                      </div>
                    </div>
                    <div style={{ background: 'var(--bg-primary)', padding: '0.65rem', borderRadius: '6px' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Security Risk</div>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: simResult.security_risk === 'High' ? '#f43f5e' : simResult.security_risk === 'Medium' ? '#f59e0b' : '#10b981' }}>
                        {simResult.security_risk || 'Low'}
                      </div>
                    </div>
                    <div style={{ background: 'var(--bg-primary)', padding: '0.65rem', borderRadius: '6px' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Est. Duration</div>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: '#8b5cf6' }}>
                        {Math.round(simResult.estimated_duration_minutes)}m
                      </div>
                    </div>
                  </div>

                  {/* Why This Prediction? Explainability Drivers */}
                  {simResult.explanation && simResult.explanation.length > 0 && (
                    <div style={{ marginTop: '1rem', fontSize: '0.8rem', background: 'var(--bg-primary)', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                      <strong style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.4rem' }}>
                        <Sparkles size={14} /> Why this prediction? (Model Feature Drivers):
                      </strong>
                      <ul style={{ listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: '0.35rem', paddingLeft: 0, margin: 0 }}>
                        {simResult.explanation.map((exp, idx) => (
                          <li key={idx} style={{ color: 'var(--text-main)', fontSize: '0.78rem' }}>
                            • <strong>{exp.factor}:</strong> {exp.detail}
                          </li>
                        ))}
                      </ul>

                      {/* Top Feature Importance Weights */}
                      <div style={{ marginTop: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
                          Hold-out Evaluated Feature Weights:
                        </span>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', fontSize: '0.7rem' }}>
                          <span style={{ background: 'rgba(59,130,246,0.15)', padding: '1px 6px', borderRadius: '3px', color: '#93c5fd' }}>
                            hour (13.3%)
                          </span>
                          <span style={{ background: 'rgba(59,130,246,0.15)', padding: '1px 6px', borderRadius: '3px', color: '#93c5fd' }}>
                            cos_hour (10.7%)
                          </span>
                          <span style={{ background: 'rgba(59,130,246,0.15)', padding: '1px 6px', borderRadius: '3px', color: '#93c5fd' }}>
                            temperature (10.2%)
                          </span>
                          <span style={{ background: 'rgba(59,130,246,0.15)', padding: '1px 6px', borderRadius: '3px', color: '#93c5fd' }}>
                            security_score (8.5%)
                          </span>
                          <span style={{ background: 'rgba(59,130,246,0.15)', padding: '1px 6px', borderRadius: '3px', color: '#93c5fd' }}>
                            sin_hour (8.5%)
                          </span>
                        </div>
                      </div>

                      <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.5rem', marginBottom: 0, fontStyle: 'italic' }}>
                        * Statistical feature importance reflects correlations in the trained decision trees; it is not presented as causal proof.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
