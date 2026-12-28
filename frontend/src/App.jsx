import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import SearchBar from './components/SearchBar';
import VehicleSelector from './components/VehicleSelector';
import MapContainer from './components/MapContainer';
import ParkingList from './components/ParkingList';
import AvailabilityGraph from './components/AvailabilityGraph';
import PredictionModal from './components/PredictionModal';
import AdminDashboard from './components/AdminDashboard';
import LoginPage from './components/LoginPage';
import Footer from './components/Footer';
import { api } from './services/api';
import { BarChart3, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('driver');
  const [coordinates, setCoordinates] = useState({ lat: 28.6139, lon: 77.2090 });
  const [locationName, setLocationName] = useState('Central Delhi (Connaught Place)');
  const [radius, setRadius] = useState(3000);
  const [selectedVehicle, setSelectedVehicle] = useState('4XL car');
  const [sortBy, setSortBy] = useState('smart_score');
  const [showAvailabilityGraph, setShowAvailabilityGraph] = useState(true);

  const [places, setPlaces] = useState([]);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [backendStatus, setBackendStatus] = useState(null);

  // Authentication & Profile state
  const [authUser, setAuthUser] = useState(() => {
    try {
      const saved = localStorage.getItem('smartpark_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Theme state: Default LIGHT theme as requested
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('smartpark_theme') || 'light';
  });

  // Apply theme to document element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('smartpark_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Prediction modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('forecast');
  const [modalPlace, setModalPlace] = useState(null);

  // Validate active auth token on mount
  useEffect(() => {
    const token = localStorage.getItem('smartpark_token');
    if (token) {
      api.getMe(token)
        .then((userData) => {
          const userWithToken = { ...userData, access_token: token };
          setAuthUser(userWithToken);
          localStorage.setItem('smartpark_user', JSON.stringify(userWithToken));
        })
        .catch(() => {
          // Token expired or invalid
          localStorage.removeItem('smartpark_token');
          localStorage.removeItem('smartpark_user');
          setAuthUser(null);
        });
    }
  }, []);

  const handleLoginSuccess = (userData) => {
    setAuthUser(userData);
    setShowLoginModal(false);
  };

  const handleLogout = async () => {
    await api.logout();
    setAuthUser(null);
  };

  const loadParkingData = useCallback(async (lat, lon, rad, vehicle, sort) => {
    setIsLoading(true);
    try {
      const res = await api.getRecommendations({
        user_latitude: lat,
        user_longitude: lon,
        radius_meters: rad,
        vehicle_type: vehicle,
        sort_by: sort
      });
      if (res && res.ranked_places) {
        setPlaces(res.ranked_places);
        if (res.ranked_places.length > 0) {
          setSelectedPlace(res.ranked_places[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load recommendations:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial mount load
  useEffect(() => {
    let cancelled = false;
    async function initApp() {
      try {
        const status = await api.checkHealth();
        if (!cancelled) {
          setBackendStatus(status);
        }
      } catch {
        // handled by checkHealth fallback
      }
      try {
        const res = await api.getRecommendations({
          user_latitude: coordinates.lat,
          user_longitude: coordinates.lon,
          radius_meters: radius,
          vehicle_type: selectedVehicle,
          sort_by: sortBy
        });
        if (!cancelled && res && res.ranked_places) {
          setPlaces(res.ranked_places);
          if (res.ranked_places.length > 0) {
            setSelectedPlace(res.ranked_places[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load recommendations:', err);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    initApp();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchSubmit = (lat, lon, rad) => {
    const targetRad = rad || radius;
    setCoordinates({ lat, lon });
    loadParkingData(lat, lon, targetRad, selectedVehicle, sortBy);
  };

  const handleVehicleChange = (newVehicle) => {
    setSelectedVehicle(newVehicle);
    loadParkingData(coordinates.lat, coordinates.lon, radius, newVehicle, sortBy);
  };

  const handleSortChange = (newSort) => {
    setSortBy(newSort);
    loadParkingData(coordinates.lat, coordinates.lon, radius, selectedVehicle, newSort);
  };

  const handleOpenForecast = (place) => {
    setModalPlace(place);
    setModalMode('forecast');
    setIsModalOpen(true);
  };

  const handleOpenPrediction = (place) => {
    setModalPlace(place);
    setModalMode('simulation');
    setIsModalOpen(true);
  };

  const handleRefresh = useCallback(async () => {
    const status = await api.checkHealth();
    setBackendStatus(status);
    loadParkingData(coordinates.lat, coordinates.lon, radius, selectedVehicle, sortBy);
  }, [coordinates.lat, coordinates.lon, radius, selectedVehicle, sortBy, loadParkingData]);

  return (
    <div className="app-container" data-theme={theme}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        backendStatus={backendStatus}
        onRefresh={handleRefresh}
        authUser={authUser}
        onOpenLogin={() => setShowLoginModal(true)}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="main-content">
        {backendStatus?.status === 'offline' && (
          <div className="alert-banner error" style={{ marginBottom: '1rem' }}>
            <AlertCircle size={16} />
            <span>
              <strong>Backend offline:</strong> Login, location search, and availability/occupancy graphs require the FastAPI server on port <code>8000</code>. Start it with: <code>python -m uvicorn app.main:app --app-dir backend --reload --port 8000</code>, then click <strong>Refresh</strong>.
            </span>
          </div>
        )}
        {activeTab === 'driver' ? (
          <div>
            {/* Search, Location & Vehicle Bar */}
            <SearchBar
              locationName={locationName}
              setLocationName={setLocationName}
              coordinates={coordinates}
              setCoordinates={setCoordinates}
              radius={radius}
              setRadius={setRadius}
              onSearchSubmit={handleSearchSubmit}
              isLoading={isLoading}
            />

            <div style={{ marginBottom: '1.25rem' }}>
              <VehicleSelector
                selectedVehicle={selectedVehicle}
                onSelectVehicle={handleVehicleChange}
              />
            </div>

            {/* Toggleable Availability Graph Section */}
            <div className="graph-toggle-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BarChart3 size={18} color="var(--accent-blue)" />
                <span className="graph-toggle-title">
                  Parking Availability Dashboard & Diurnal Projections
                </span>
                <span className="badge-tag">
                  Interactive Graph
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAvailabilityGraph(!showAvailabilityGraph)}
                className="btn-toggle-graph"
              >
                {showAvailabilityGraph ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                <span>{showAvailabilityGraph ? 'Hide Graph' : 'Show Graph'}</span>
              </button>
            </div>

            {showAvailabilityGraph && (
              <AvailabilityGraph
                coordinates={coordinates}
                radius={radius}
                vehicleType={selectedVehicle}
              />
            )}

            {/* Split Grid: Interactive Map & Live List */}
            <div className="dashboard-grid">
              <MapContainer
                coordinates={coordinates}
                radius={radius}
                places={places}
                selectedPlace={selectedPlace}
                onSelectPlace={setSelectedPlace}
                onOpenPrediction={handleOpenPrediction}
              />

              <ParkingList
                places={places}
                selectedPlace={selectedPlace}
                onSelectPlace={setSelectedPlace}
                onOpenPrediction={handleOpenPrediction}
                onOpenForecast={handleOpenForecast}
                sortBy={sortBy}
                setSortBy={handleSortChange}
                selectedVehicle={selectedVehicle}
                isLoading={isLoading}
              />
            </div>
          </div>
        ) : (
          <AdminDashboard
            authUser={authUser}
            onOpenLogin={() => setShowLoginModal(true)}
          />
        )}
      </main>

      <Footer />

      {/* Login & Registration Modal */}
      {showLoginModal && (
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          onBackToDriver={() => setShowLoginModal(false)}
        />
      )}

      {/* Prediction & Forecast Modal */}
      <PredictionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialPlace={modalPlace}
        mode={modalMode}
      />
    </div>
  );
}
