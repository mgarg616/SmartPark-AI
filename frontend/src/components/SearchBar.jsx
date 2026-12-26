import React, { useState, useRef } from 'react';
import { Search, Navigation, AlertCircle, MapPin, Loader2, Compass, CheckCircle2, ChevronRight, X } from 'lucide-react';
import { api } from '../services/api';

const POPULAR_LOCATIONS = [
  { name: 'Connaught Place, Delhi', query: 'Connaught Place', lat: 28.6315, lon: 77.2167 },
  { name: 'India Gate, Delhi', query: 'India Gate', lat: 28.6129, lon: 77.2295 },
  { name: 'BHU Varanasi', query: 'Banaras Hindu University', lat: 25.2677, lon: 82.9913 },
  { name: 'Chandni Chowk, Delhi', query: 'Chandni Chowk', lat: 28.6562, lon: 77.2310 },
  { name: 'IIT Delhi', query: 'IIT Delhi', lat: 28.5450, lon: 77.1926 },
  { name: 'Mumbai CST', query: 'Mumbai', lat: 19.0760, lon: 72.8777 }
];

export default function SearchBar({
  locationName,
  setLocationName,
  coordinates,
  setCoordinates,
  radius,
  setRadius,
  onSearchSubmit,
  isLoading
}) {
  const [query, setQuery] = useState('');
  const [geoError, setGeoError] = useState(null);
  const [geoNotice, setGeoNotice] = useState(null);
  const [isGeolocating, setIsGeolocating] = useState(false);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [searchMode, setSearchMode] = useState('Manual Search');
  const [candidates, setCandidates] = useState([]);
  const [showCandidates, setShowCandidates] = useState(false);

  const abortControllerRef = useRef(null);
  const searchVersionRef = useRef(0);

  const handleGetCurrentLocation = () => {
    setGeoError(null);
    setGeoNotice(null);
    setShowCandidates(false);

    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is not supported on this device.');
      return;
    }

    setIsGeolocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsGeolocating(false);
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        setCoordinates({ lat, lon });
        const name = `GPS Location (${lat.toFixed(3)}, ${lon.toFixed(3)})`;
        setLocationName(name);
        setSearchMode('Browser GPS');
        onSearchSubmit(lat, lon, radius);
      },
      (error) => {
        setIsGeolocating(false);
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setGeoError('GPS permission denied. Please search your address manually.');
            break;
          case error.POSITION_UNAVAILABLE:
            setGeoError('GPS position unavailable. Please search your address manually.');
            break;
          case error.TIMEOUT:
            setGeoError('GPS request timed out. Please retry or search manually.');
            break;
          default:
            setGeoError('Unable to retrieve GPS coordinates.');
        }
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleManualSearch = async (e) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    // Abort previous in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const currentVersion = ++searchVersionRef.current;

    setIsSearchingPlaces(true);
    setGeoError(null);
    setGeoNotice(null);
    setCandidates([]);
    setShowCandidates(false);

    try {
      const res = await api.geocodePlace(trimmed, abortControllerRef.current.signal);

      // Guard against race condition: ignore if newer search started
      if (currentVersion !== searchVersionRef.current) return;

      if (!res.success || !res.results || res.results.length === 0) {
        setGeoError(res.diagnostic || `We couldn't find "${trimmed}". Try adding the city name or landmark.`);
        return;
      }

      // If ambiguous or multiple results returned, show candidate selector
      if (res.results.length > 1) {
        setCandidates(res.results);
        setShowCandidates(true);
        if (res.diagnostic) {
          setGeoNotice(res.diagnostic);
        }
        return;
      }

      // Exactly 1 match
      const topResult = res.results[0];
      applySelectedLocation(topResult, 'Manual Address Search');
      if (topResult.is_broader_match || res.diagnostic) {
        setGeoNotice(res.diagnostic || `Exact POI not found in map data. Showing area: ${topResult.display_name.split(',')[0]}`);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (currentVersion !== searchVersionRef.current) return;
      setGeoError(`Location search notice: ${err.message || 'Service temporarily unreachable'}`);
    } finally {
      if (currentVersion === searchVersionRef.current) {
        setIsSearchingPlaces(false);
      }
    }
  };

  const applySelectedLocation = (candidate, mode = 'Manual Selection') => {
    setShowCandidates(false);
    setCandidates([]);
    const newCoords = { lat: candidate.latitude, lon: candidate.longitude };
    const cleanName = candidate.display_name.split(',')[0].trim();
    setCoordinates(newCoords);
    setLocationName(cleanName);
    setSearchMode(mode);
    setQuery(cleanName);
    onSearchSubmit(newCoords.lat, newCoords.lon, radius);

    if (candidate.is_broader_match) {
      setGeoNotice(`Exact landmark not mapped. Using area center: ${candidate.display_name.split(',').slice(0, 2).join(',')}`);
    }
  };

  const handleQuickSelect = (loc) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setGeoError(null);
    setGeoNotice(null);
    setShowCandidates(false);
    setQuery(loc.query);
    const newCoords = { lat: loc.lat, lon: loc.lon };
    setCoordinates(newCoords);
    setLocationName(loc.name);
    setSearchMode('Quick Landmark');
    onSearchSubmit(loc.lat, loc.lon, radius);
  };

  return (
    <div className="top-controls-card">
      {/* Search Input Row */}
      <div className="search-row">
        <form onSubmit={handleManualSearch} className="search-input-group">
          <Search className="search-icon-left" size={18} />
          <input
            type="text"
            className="search-input"
            placeholder="Search address, college, intersection (e.g. Verka Chowk Ludhiana, India Gate, Patiala)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="submit"
            className="search-btn"
            style={{ marginLeft: '0.5rem' }}
            disabled={isSearchingPlaces || isLoading}
          >
            {isSearchingPlaces ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            Search
          </button>
        </form>

        <button
          className="btn-action btn-secondary"
          onClick={handleGetCurrentLocation}
          disabled={isGeolocating}
          title="Use browser GPS geolocation"
        >
          {isGeolocating ? <Loader2 size={16} className="animate-spin" /> : <Navigation size={16} color="var(--accent-blue)" />}
          <span>{isGeolocating ? 'Locating...' : 'My Location'}</span>
        </button>
      </div>

      {/* Multiple Candidates Selection Dropdown / Card */}
      {showCandidates && candidates.length > 0 && (
        <div className="candidates-picker-card">
          <div className="candidates-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Compass size={16} color="var(--accent-blue)" />
              <strong>Multiple locations matched your search ({candidates.length})</strong>
            </div>
            <button
              type="button"
              className="btn-icon-subtle"
              onClick={() => setShowCandidates(false)}
              title="Close list"
            >
              <X size={16} />
            </button>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
            Please select your intended branch, landmark or locality:
          </p>
          <div className="candidates-list">
            {candidates.map((cand, idx) => (
              <div
                key={idx}
                className="candidate-item"
                onClick={() => applySelectedLocation(cand, 'Matched Selection')}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>
                    {cand.display_name.split(',')[0]}
                    {cand.is_broader_match && (
                      <span className="badge-broader">Broader Area</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    {cand.display_name}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-select-candidate"
                  onClick={(e) => {
                    e.stopPropagation();
                    applySelectedLocation(cand, 'Matched Selection');
                  }}
                >
                  <span>Select</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Landmark Chips */}
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.5rem' }}>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <Compass size={12} /> Popular:
        </span>
        {POPULAR_LOCATIONS.map((loc) => (
          <button
            key={loc.name}
            type="button"
            onClick={() => handleQuickSelect(loc)}
            className="chip-landmark"
          >
            {loc.name}
          </button>
        ))}
      </div>

      {/* Friendly Error Notice */}
      {geoError && (
        <div className="alert-banner error">
          <AlertCircle size={16} />
          <span>{geoError}</span>
        </div>
      )}

      {/* Info Notice (e.g. broader area match) */}
      {geoNotice && (
        <div className="alert-banner info">
          <CheckCircle2 size={16} />
          <span>{geoNotice}</span>
        </div>
      )}

      {/* Active Center & Radius Filter Row */}
      <div className="filter-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
          <MapPin size={16} color="var(--accent-blue)" />
          <span style={{ color: 'var(--text-muted)' }}>Active Center:</span>
          <strong style={{ color: 'var(--text-main)' }}>{locationName}</strong>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
            ({coordinates.lat.toFixed(4)}, {coordinates.lon.toFixed(4)})
          </span>
          <span className="badge-mode">
            {searchMode}
          </span>
        </div>

        <div className="radius-control">
          <span>Search Radius:</span>
          <input
            type="range"
            min="500"
            max="10000"
            step="250"
            value={radius}
            onChange={(e) => {
              const r = parseInt(e.target.value, 10);
              setRadius(r);
              onSearchSubmit(coordinates.lat, coordinates.lon, r);
            }}
            className="radius-slider"
          />
          <span className="radius-val">{(radius / 1000).toFixed(1)} km</span>
        </div>
      </div>
    </div>
  );
}
