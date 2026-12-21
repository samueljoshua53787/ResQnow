import { fetchApi } from './api';

export const getProfile = async () => {
  return await fetchApi('/user/profile');
};

export const getEmergencyContacts = async () => {
  return await fetchApi('/user/contacts');
};

export const saveEmergencyContacts = async (contacts) => {
  return await fetchApi('/user/contacts', {
    method: 'POST',
    body: JSON.stringify({ contacts })
  });
};
