import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getProfile } from '../services/userService';

const AuthContext = createContext();

export const DEMO_PROFILES = {
  user: {
    id: 101,
    name: 'Rahul Verma (Driver)',
    email: 'rahul.driver@resqnow.org',
    role: 'user',
    bloodGroup: 'O+',
    allergies: 'Penicillin, Sulfa drugs',
    emergencyContact: '+91 98765 43210',
    isVerified: true
  },
  ambulance: {
    id: 102,
    name: 'Paramedic Dave',
    email: 'dave.paramedic@resqnow.org',
    role: 'ambulance',
    vehicleNo: 'KA-04-AMB-108',
    vehicleType: 'ALS Advanced Life Support Ambulance',
    baseLocation: 'Bangalore Central Emergency Depot',
    isVerified: true
  },
  hospital: {
    id: 103,
    name: 'Manipal Hospital Trauma Center',
    email: 'er.manipal@resqnow.org',
    role: 'hospital',
    registrationNo: 'HOSP-BLR-001',
    address: '98 HAL Old Airport Rd, Kodihalli, Bengaluru 560017',
    contactNo: '+91 80 2502 4444',
    isVerified: true
  }
};

export const AuthProvider = ({ children }) => {
  // Tab-isolated session user state
  const [user, setUser] = useState(() => {
    // Priority 1: Isolated sessionStorage for this specific browser tab
    const tabUser = sessionStorage.getItem('resqnow_user');
    if (tabUser) {
      try {
        return JSON.parse(tabUser);
      } catch (e) {}
    }
    // Priority 2: Shared localStorage
    const localUser = localStorage.getItem('resqnow_user');
    if (localUser) {
      try {
        return JSON.parse(localUser);
      } catch (e) {}
    }
    return null;
  });

  const [loading, setLoading] = useState(false);

  // Set Tab-Specific Role Session (ensures 3 tabs run independently without collision)
  const setRoleSession = useCallback((role) => {
    const profile = DEMO_PROFILES[role] || {
      id: 101,
      role,
      name: `Demo ${role}`,
      isVerified: true
    };
    setUser(profile);
    sessionStorage.setItem('resqnow_user', JSON.stringify(profile));
    sessionStorage.setItem('resqnow_role', role);
    sessionStorage.setItem('resqnow_access_token', `demo_token_${role}`);
    return profile;
  }, []);

  const login = (userData, tokens) => {
    setUser(userData);
    sessionStorage.setItem('resqnow_user', JSON.stringify(userData));
    sessionStorage.setItem('resqnow_role', userData.role);
    if (tokens?.accessToken) {
      sessionStorage.setItem('resqnow_access_token', tokens.accessToken);
      localStorage.setItem('resqnow_access_token', tokens.accessToken);
    }
    localStorage.setItem('resqnow_user', JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    sessionStorage.removeItem('resqnow_user');
    sessionStorage.removeItem('resqnow_role');
    sessionStorage.removeItem('resqnow_access_token');
    localStorage.removeItem('resqnow_access_token');
    localStorage.removeItem('resqnow_refresh_token');
    localStorage.removeItem('resqnow_user');
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      const next = { ...prev, ...updatedFields };
      sessionStorage.setItem('resqnow_user', JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        updateUser,
        setRoleSession,
        DEMO_PROFILES
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
