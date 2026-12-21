const config = require('../config/env');
const logger = require('../utils/logger');

/**
 * Haversine formula to compute distance in km between two lat/lng coordinates
 */
const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Fetch OSRM driving route between start and end coordinates
 */
const getRouteCoordinates = async (startLat, startLng, endLat, endLng) => {
  try {
    const url = `${config.OSRM_URL}/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      const data = await res.json();
      if (data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        return {
          distanceKm: (route.distance / 1000).toFixed(2),
          durationMins: Math.round(route.duration / 60),
          coordinates: route.geometry.coordinates.map(coord => [coord[1], coord[0]]) // convert [lng, lat] to [lat, lng]
        };
      }
    }
  } catch (err) {
    logger.warn(`OSRM Route lookup failed (${err.message}). Using direct geodesic line fallback.`);
  }

  // Fallback direct distance calculation
  const dist = calculateDistanceKm(startLat, startLng, endLat, endLng);
  return {
    distanceKm: dist.toFixed(2),
    durationMins: Math.round(dist * 2.5), // rough urban driving estimate (~25 km/h)
    coordinates: [[startLat, startLng], [endLat, endLng]]
  };
};

module.exports = {
  calculateDistanceKm,
  getRouteCoordinates
};
