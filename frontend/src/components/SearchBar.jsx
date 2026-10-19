import React, { useState } from 'react';
import { Search, Navigation, AlertCircle, MapPin, Loader2, Compass } from 'lucide-react';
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
  const [isGeolocating, setIsGeolocating] = useState(false);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [searchMode, setSearchMode] = useState('Manual Search');

  const handleGetCurrentLocation = () => {
    setGeoError(null);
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
            setGeoError('GPS location permission was denied. Type any address or landmark below to search.');
            break;
          case error.POSITION_UNAVAILABLE:
            setGeoError('GPS position is currently unavailable. Please enter an address manually.');
            break;
          case error.TIMEOUT:
            setGeoError('Location request timed out. Please retry or search an address manually.');
            break;
          default:
            setGeoError('Unable to retrieve GPS coordinates. Please search manually.');
        }
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleManualSearch = async (e) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;

    setIsSearchingPlaces(true);
    setGeoError(null);

    try {
      const res = await api.geocodePlace(query);
      if (res.results && res.results.length > 0) {
        const topResult = res.results[0];
        const newCoords = { lat: topResult.latitude, lon: topResult.longitude };
        const cleanName = topResult.display_name.split(',')[0];
        setCoordinates(newCoords);
        setLocationName(cleanName);
        setSearchMode('Manual Address Search');
        onSearchSubmit(newCoords.lat, newCoords.lon, radius);
      } else {
        setGeoError(`No locations found matching "${query}". Try landmarks like Connaught Place, India Gate, or Varanasi.`);
      }
    } catch (err) {
      setGeoError(`Geocoding error: ${err.message || 'Service unreachable'}`);
    } finally {
      setIsSearchingPlaces(false);
    }
  };

  const handleQuickSelect = (loc) => {
    setGeoError(null);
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
            placeholder="Search any address, landmark, college, or market (e.g. Connaught Place, India Gate, BHU Varanasi)..."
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
          {isGeolocating ? <Loader2 size={16} className="animate-spin" /> : <Navigation size={16} color="#3b82f6" />}
          <span>{isGeolocating ? 'Locating...' : 'My Location'}</span>
        </button>
      </div>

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
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '12px',
              padding: '2px 8px',
              fontSize: '0.72rem',
              color: '#93c5fd',
              cursor: 'pointer',
              transition: 'background 0.2s'
            }}
          >
            {loc.name}
          </button>
        ))}
      </div>

      {geoError && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.82rem',
          color: '#f43f5e',
          background: 'rgba(244,63,94,0.1)',
          padding: '0.5rem 0.75rem',
          borderRadius: '6px',
          marginTop: '0.5rem'
        }}>
          <AlertCircle size={15} />
          <span>{geoError}</span>
        </div>
      )}

      {/* Active Center & Radius Filter Row */}
      <div className="filter-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
          <MapPin size={16} color="#3b82f6" />
          <span style={{ color: 'var(--text-muted)' }}>Active Center:</span>
          <strong style={{ color: '#fff' }}>{locationName}</strong>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
            ({coordinates.lat.toFixed(4)}, {coordinates.lon.toFixed(4)})
          </span>
          <span style={{
            fontSize: '0.68rem',
            padding: '1px 6px',
            borderRadius: '4px',
            background: 'rgba(59,130,246,0.15)',
            color: '#60a5fa',
            fontWeight: 600
          }}>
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
              const r = parseInt(e.target.value);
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
