import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import styles from './Navbar.module.css';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';
import { Shield, LogOut, Car, Ambulance, Building2 } from 'lucide-react';

export const Navbar = () => {
  const { user, logout, setRoleSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleQuickSwitchRole = (role) => {
    setRoleSession(role);
    if (role === 'user') navigate('/dashboard');
    else if (role === 'ambulance') navigate('/ambulance-dashboard');
    else if (role === 'hospital') navigate('/hospital-dashboard');
  };

  return (
    <nav className={styles.navbar}>
      <Link to="/" className={styles.logoArea}>
        <div className={styles.logoIcon}>
          <Shield size={24} />
        </div>
        <span className={styles.brandName}>
          ResQ<span className={styles.brandAccent}>now</span>
        </span>
      </Link>

      <div className={styles.userNav}>
        {/* Quick Cross-Portal Switcher Pills */}
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <button
            onClick={() => handleQuickSwitchRole('user')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 10px',
              borderRadius: '999px',
              fontSize: '0.75rem',
              fontWeight: '700',
              cursor: 'pointer',
              background: location.pathname === '/dashboard' ? 'rgba(255, 107, 0, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: location.pathname === '/dashboard' ? '1px solid var(--accent-orange)' : '1px solid rgba(255, 255, 255, 0.1)',
              color: location.pathname === '/dashboard' ? 'var(--accent-orange)' : 'var(--text-secondary)'
            }}
            title="Switch to Driver Safety Dashboard"
          >
            <Car size={13} /> Driver
          </button>

          <button
            onClick={() => handleQuickSwitchRole('ambulance')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 10px',
              borderRadius: '999px',
              fontSize: '0.75rem',
              fontWeight: '700',
              cursor: 'pointer',
              background: location.pathname === '/ambulance-dashboard' ? 'rgba(255, 107, 0, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: location.pathname === '/ambulance-dashboard' ? '1px solid var(--accent-orange)' : '1px solid rgba(255, 255, 255, 0.1)',
              color: location.pathname === '/ambulance-dashboard' ? 'var(--accent-orange)' : 'var(--text-secondary)'
            }}
            title="Switch to 108 Ambulance Mission Console"
          >
            <Ambulance size={13} /> Ambulance
          </button>

          <button
            onClick={() => handleQuickSwitchRole('hospital')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 10px',
              borderRadius: '999px',
              fontSize: '0.75rem',
              fontWeight: '700',
              cursor: 'pointer',
              background: location.pathname === '/hospital-dashboard' ? 'rgba(255, 107, 0, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: location.pathname === '/hospital-dashboard' ? '1px solid var(--accent-orange)' : '1px solid rgba(255, 255, 255, 0.1)',
              color: location.pathname === '/hospital-dashboard' ? 'var(--accent-orange)' : 'var(--text-secondary)'
            }}
            title="Switch to Hospital ER Command Bay"
          >
            <Building2 size={13} /> Hospital ER
          </button>
        </div>

        {user ? (
          <div className={styles.profileBadge}>
            <div className={styles.roleTag}>
              {user.role === 'ambulance' ? (
                <span className={styles.tagAmb}>Ambulance #108</span>
              ) : user.role === 'hospital' ? (
                <span className={styles.tagHosp}>Hospital ER</span>
              ) : (
                <span className={styles.tagUser}>Driver / Victim</span>
              )}
            </div>
            <span className={styles.userName}>{user.name || user.email}</span>
            <button className={styles.iconBtn} onClick={handleLogout} title="Sign Out">
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <div className={styles.authLinks}>
            <Link to="/">
              <Button variant="secondary" size="small">Select Role</Button>
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};
