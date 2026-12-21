import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import styles from './MapView.module.css';

const BANGALORE_CENTER = [12.9716, 77.5946];

// Custom Leaflet Icons with emergency beacon pulse animations
const createCustomIcon = (color, labelSymbol, animType = 'none') => {
  const animStyle = animType === 'crash'
    ? 'animation: marker-pulse 1.2s infinite;'
    : animType === 'amb'
    ? 'animation: amb-pulse 1.5s infinite;'
    : '';

  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `<div style="
      background-color: ${color};
      width: 38px;
      height: 38px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 800;
      font-size: 17px;
      border: 2.5px solid #ffffff;
      box-shadow: 0 0 18px ${color};
      ${animStyle}
      transition: transform 0.3s ease;
    ">${labelSymbol}</div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19]
  });
};

const userIcon = createCustomIcon('#FF6B00', '🚗', 'amb');
const crashIcon = createCustomIcon('#FF1744', '💥', 'crash');
const ambulanceIcon = createCustomIcon('#00B0FF', '🚑', 'amb');
const hospitalIcon = createCustomIcon('#00E676', '🏥');

function MapRecenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);
  return null;
}

export const MapView = ({
  userLocation,
  crashLocation,
  ambulances = [],
  hospitals = [],
  routeCoordinates = [],
  height = '380px'
}) => {
  const mapCenter = userLocation
    ? [userLocation.lat, userLocation.lng]
    : (crashLocation ? [crashLocation.lat, crashLocation.lng] : BANGALORE_CENTER);

  return (
    <div className={styles.mapContainer} style={{ height }}>
      <MapContainer
        center={mapCenter}
        zoom={13}
        scrollWheelZoom={true}
        style={{ width: '100%', height: '100%' }}
      >
        {/* 100% Free OpenStreetMap Standard Tiles - No API Key Required Ever */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <MapRecenter center={mapCenter} />

        {/* User Vehicle Location */}
        {userLocation && (
          <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
            <Popup className={styles.darkPopup}>
              <strong style={{ color: '#FF6B00' }}>🚗 Vehicle Live Position</strong>
              <br />
              Lat: {userLocation.lat.toFixed(4)}, Lng: {userLocation.lng.toFixed(4)}
            </Popup>
          </Marker>
        )}

        {/* Crash Event Incident Beacon */}
        {crashLocation && (
          <Marker position={[crashLocation.lat, crashLocation.lng]} icon={crashIcon}>
            <Popup className={styles.darkPopup}>
              <strong style={{ color: '#FF1744' }}>🚨 Accident Crash Coordinates</strong>
              <br />
              Lat: {crashLocation.lat.toFixed(4)}, Lng: {crashLocation.lng.toFixed(4)}
            </Popup>
          </Marker>
        )}

        {/* Ambulances */}
        {ambulances.map((amb, idx) => (
          <Marker
            key={`amb-${idx}`}
            position={[amb.location?.lat || amb.lat, amb.location?.lng || amb.lng]}
            icon={ambulanceIcon}
          >
            <Popup className={styles.darkPopup}>
              <strong style={{ color: '#00B0FF' }}>🚑 Ambulance Unit #{amb.id || idx + 1}</strong>
              <br />
              Driver: {amb.driverName || 'Verified Unit'}
            </Popup>
          </Marker>
        ))}

        {/* Hospitals */}
        {hospitals.map((hosp, idx) => (
          <Marker
            key={`hosp-${idx}`}
            position={[hosp.location?.lat || hosp.lat, hosp.location?.lng || hosp.lng]}
            icon={hospitalIcon}
          >
            <Popup className={styles.darkPopup}>
              <strong style={{ color: '#00E676' }}>🏥 {hosp.name}</strong>
              <br />
              Available Beds: <span style={{ color: '#00E676', fontWeight: 'bold' }}>{hosp.availableBeds || hosp.available_beds || 12}</span>
              <br />
              Contact: {hosp.contactNo || hosp.contact_no || '+91 80 2502 4444'}
            </Popup>
          </Marker>
        ))}

        {/* Navigation Polyline Route */}
        {routeCoordinates.length > 0 && (
          <Polyline
            positions={routeCoordinates}
            pathOptions={{
              color: '#FF6B00',
              weight: 6,
              opacity: 0.95,
              dashArray: '8, 8'
            }}
          />
        )}
      </MapContainer>
    </div>
  );
};
