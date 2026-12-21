import { fetchApi } from './api';

export const getAmbulanceProfile = async () => {
  return await fetchApi('/ambulance/profile');
};

export const getActiveIncidents = async () => {
  return await fetchApi('/ambulance/incidents');
};

export const acceptIncident = async (incidentId, driverCoords = {}) => {
  return await fetchApi(`/ambulance/accept/${incidentId}`, {
    method: 'POST',
    body: JSON.stringify(driverCoords)
  });
};

export const getRecommendedHospitals = async (lat, lng) => {
  return await fetchApi(`/ambulance/hospitals?lat=${lat}&lng=${lng}`);
};

export const notifyHospital = async (payload) => {
  return await fetchApi('/ambulance/notify-hospital', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
};
