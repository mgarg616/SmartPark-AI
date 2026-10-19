import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import SearchBar from './components/SearchBar';
import VehicleSelector from './components/VehicleSelector';
import MapContainer from './components/MapContainer';
import ParkingList from './components/ParkingList';
import AvailabilityGraph from './components/AvailabilityGraph';
import PredictionModal from './components/PredictionModal';
import AdminDashboard from './components/AdminDashboard';
import Footer from './components/Footer';
import { api } from './services/api';
import { BarChart3, ChevronDown, ChevronUp } from 'lucide-react';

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

  // Prediction modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('forecast');
  const [modalPlace, setModalPlace] = useState(null);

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

  // Initial mount load (runs exactly once)
  useEffect(() => {
    api.checkHealth().then(setBackendStatus).catch(() => {});
    loadParkingData(coordinates.lat, coordinates.lon, radius, selectedVehicle, sortBy);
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

  return (
    <div className="app-container">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        backendStatus={backendStatus}
        onRefresh={() => loadParkingData(coordinates.lat, coordinates.lon, radius, selectedVehicle, sortBy)}
      />

      <main className="main-content">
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
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
              background: 'var(--bg-card)',
              padding: '0.65rem 1rem',
              borderRadius: '8px',
              border: '1px solid var(--border-color)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BarChart3 size={18} color="#06b6d4" />
                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff' }}>
                  Parking Availability Dashboard & Diurnal Projections
                </span>
                <span style={{ fontSize: '0.72rem', background: 'rgba(6,182,212,0.15)', color: '#06b6d4', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                  Interactive Graph
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAvailabilityGraph(!showAvailabilityGraph)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid var(--border-color)',
                  color: '#e2e8f0',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {showAvailabilityGraph ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                {showAvailabilityGraph ? 'Hide Graph' : 'Show Graph'}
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
          <AdminDashboard />
        )}
      </main>

      <Footer />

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
