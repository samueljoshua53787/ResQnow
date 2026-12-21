import { fetchApi } from './api';

export const registerUser = async (payload) => {
  return await fetchApi('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
};

export const loginUser = async (payload) => {
  return await fetchApi('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
};

export const sendOtp = async (email, purpose = 'login') => {
  return await fetchApi('/auth/send-otp', {
    method: 'POST',
    body: JSON.stringify({ email, purpose })
  });
};

export const verifyOtp = async (email, otp, purpose = 'email_verification') => {
  return await fetchApi('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ email, otp, purpose })
  });
};

export const forgotPassword = async (email) => {
  return await fetchApi('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
};

export const resetPassword = async (payload) => {
  return await fetchApi('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
};
