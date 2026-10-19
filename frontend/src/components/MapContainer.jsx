import React, { useEffect } from 'react';
import { MapContainer as LeafletMap, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Navigation } from 'lucide-react';

// Custom Map Center Updater with smooth flyTo animation
function MapUpdater({ lat, lon, zoom = 13 }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lon) {
      map.invalidateSize();
      map.flyTo([lat, lon], zoom, { duration: 1.2 });
    }
  }, [lat, lon, zoom, map]);
  return null;
}

// Custom DivIcons to avoid leaflet png bundling issues
const createUserIcon = () =>
  L.divIcon({
    className: 'custom-user-marker',
    html: `
      <div style="
        width: 18px;
        height: 18px;
        background: #3b82f6;
        border: 3px solid #ffffff;
        border-radius: 50%;
        box-shadow: 0 0 10px rgba(59, 130, 246, 0.9);
      "></div>
    `,
    iconSize: [18, 18],
    iconAnchor: [9, 9]
  });

const createParkingIcon = (place, isSelected) => {
  const isMonitored = place.verified || place.data_state === 'ml_prediction';
  const bgColor = isSelected ? '#ec4899' : isMonitored ? '#3b82f6' : '#64748b';
  const label = isMonitored ? 'P*' : 'P';

  return L.divIcon({
    className: 'custom-parking-marker',
    html: `
      <div style="
        background: ${bgColor};
        color: #ffffff;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 800;
        font-size: 13px;
        border: 2px solid #ffffff;
        box-shadow: 0 3px 8px rgba(0,0,0,0.4);
        cursor: pointer;
        transform: ${isSelected ? 'scale(1.2)' : 'scale(1.0)'};
        transition: transform 0.2s ease;
      ">
        ${label}
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14]
  });
};

export default function MapContainer({
  coordinates,
  radius,
  places,
  selectedPlace,
  onSelectPlace,
  onOpenPrediction
}) {
  const centerPos = [coordinates.lat, coordinates.lon];

  return (
    <div className="map-card">
      <div className="map-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Navigation size={16} color="#3b82f6" />
          <span>Interactive Parking Map (OpenStreetMap)</span>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {places.length} Mapped Places in View
        </span>
      </div>

      <div className="map-view-container">
        <LeafletMap
          center={centerPos}
          zoom={13}
          style={{ width: '100%', height: '100%', minHeight: '450px' }}
          scrollWheelZoom={true}
        >
          <MapUpdater lat={coordinates.lat} lon={coordinates.lon} zoom={13} />
          
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* User Location Marker */}
          <Marker position={centerPos} icon={createUserIcon()}>
            <Popup>
              <div style={{ color: '#0f172a', fontSize: '0.85rem' }}>
                <strong>Search Center / Your Location</strong>
                <br />
                Lat: {coordinates.lat.toFixed(4)}, Lon: {coordinates.lon.toFixed(4)}
              </div>
            </Popup>
          </Marker>

          {/* Search Radius Circle */}
          <Circle
            center={centerPos}
            radius={radius}
            pathOptions={{
              color: '#3b82f6',
              fillColor: '#3b82f6',
              fillOpacity: 0.08,
              weight: 1.5,
              dashArray: '4, 4'
            }}
          />

          {/* Parking Facility Markers */}
          {places.map((place) => {
            const isSelected = selectedPlace && selectedPlace.id === place.id;
            const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`;

            return (
              <Marker
                key={place.id}
                position={[place.latitude, place.longitude]}
                icon={createParkingIcon(place, isSelected)}
                eventHandlers={{
                  click: () => onSelectPlace(place)
                }}
              >
                <Popup>
                  <div style={{ color: '#0f172a', fontSize: '0.85rem', minWidth: '200px' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: '4px' }}>
                      {place.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '6px' }}>
                      Distance: {(place.distance_meters / 1000).toFixed(2)} km | Type: {place.parking_type}
                    </div>

                    <div style={{ marginBottom: '6px' }}>
                      <span style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: place.data_state === 'ml_prediction' ? '#dbeafe' : '#f1f5f9',
                        color: place.data_state === 'ml_prediction' ? '#1d4ed8' : '#475569'
                      }}>
                        {place.data_state === 'ml_prediction' ? 'ML Model Monitored' : 'OSM Mapped (Occupancy Unknown)'}
                      </span>
                    </div>

                    {place.suitability_score !== undefined && (
                      <div style={{ fontSize: '0.75rem', margin: '4px 0' }}>
                        Vehicle Suitability: <strong>{place.suitability_score}%</strong>
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          flex: 1,
                          textAlign: 'center',
                          padding: '4px 8px',
                          background: '#3b82f6',
                          color: '#ffffff',
                          borderRadius: '4px',
                          textDecoration: 'none',
                          fontSize: '0.75rem',
                          fontWeight: 600
                        }}
                      >
                        Directions
                      </a>
                      <button
                        onClick={() => onOpenPrediction(place)}
                        style={{
                          flex: 1,
                          padding: '4px 8px',
                          background: '#0f172a',
                          color: '#ffffff',
                          borderRadius: '4px',
                          border: 'none',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        Predict
                      </button>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </LeafletMap>
      </div>
    </div>
  );
}
