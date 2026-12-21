import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { DrivingSessionProvider } from './context/DrivingSessionContext';

import { Navbar } from './components/Navbar';
import { RoleSelect } from './pages/RoleSelect';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { Permissions } from './pages/Permissions';
import { EmergencyContacts } from './pages/EmergencyContacts';
import { Dashboard } from './pages/Dashboard';
import { AmbulanceDashboard } from './pages/AmbulanceDashboard';
import { HospitalDashboard } from './pages/HospitalDashboard';

// Multi-Tab Resilient ProtectedRoute:
// Automatically initializes the tab's session to the required role if not already aligned.
// Prevents tabs from kicking users out when 3 tabs run simultaneously side-by-side.
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading, setRoleSession } = useAuth();
  const requiredRole = allowedRoles?.[0];

  useEffect(() => {
    if (!loading && requiredRole && (!user || user.role !== requiredRole)) {
      setRoleSession(requiredRole);
    }
  }, [loading, user, requiredRole, setRoleSession]);

  if (loading) return null;
  return children;
};

export const App = () => {
  return (
    <AuthProvider>
      <SocketProvider>
        <DrivingSessionProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Navbar />
            <Routes>
              {/* Public Auth Routes */}
              <Route path="/" element={<RoleSelect />} />
              <Route path="/auth/:role" element={<Login />} />
              <Route path="/register/:role" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              {/* Protected Driver / User Routes */}
              <Route
                path="/permissions"
                element={
                  <ProtectedRoute allowedRoles={['user']}>
                    <Permissions />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/emergency-contacts"
                element={
                  <ProtectedRoute allowedRoles={['user']}>
                    <EmergencyContacts />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['user']}>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />

              {/* Protected Ambulance Route */}
              <Route
                path="/ambulance-dashboard"
                element={
                  <ProtectedRoute allowedRoles={['ambulance']}>
                    <AmbulanceDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Protected Hospital Route */}
              <Route
                path="/hospital-dashboard"
                element={
                  <ProtectedRoute allowedRoles={['hospital']}>
                    <HospitalDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Catch-all Redirect */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </DrivingSessionProvider>
      </SocketProvider>
    </AuthProvider>
  );
};
