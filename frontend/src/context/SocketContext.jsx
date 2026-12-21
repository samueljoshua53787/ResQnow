import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Allow explicit backend URL via env var, or connect to port 5001 on local HTTP hosts.
    // On static HTTPS hosts like GitHub Pages (without a configured backend), skip live socket connection.
    const configuredUrl = import.meta.env.VITE_SOCKET_URL;
    const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const isHttp = window.location.protocol === 'http:';

    if (!configuredUrl && !isLocalHost && !isHttp) {
      return undefined;
    }

    const socketUrl = configuredUrl || (
      isLocalHost
        ? 'http://localhost:5001'
        : `http://${window.location.hostname}:5001`
    );

    const newSocket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true
    });

    newSocket.on('connect', () => {
      setConnected(true);
      const activeRole = user?.role || 'user';
      const activeId = user?.id || (activeRole === 'ambulance' ? 102 : activeRole === 'hospital' ? 103 : 101);
      newSocket.emit('join_role', { role: activeRole, userId: activeId });
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Re-join role room when active user role changes
  useEffect(() => {
    if (socket && connected) {
      const activeRole = user?.role || 'user';
      const activeId = user?.id || (activeRole === 'ambulance' ? 102 : activeRole === 'hospital' ? 103 : 101);
      socket.emit('join_role', { role: activeRole, userId: activeId });
    }
  }, [socket, connected, user]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
