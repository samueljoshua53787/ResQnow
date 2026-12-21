import { fetchApi } from './api';

export const getHospitalProfile = async () => {
  return await fetchApi('/hospital/profile');
};

export const updateBedCapacity = async (payload) => {
  return await fetchApi('/hospital/beds', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
};

export const getIncomingPatients = async () => {
  return await fetchApi('/hospital/patients');
};
