
import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './RoleSelect.module.css';
import { User, Ambulance, Building2, ArrowRight } from 'lucide-react';

export const RoleSelect = () => {
  const navigate = useNavigate();

  const handleRoleSelect = (role) => {
    navigate(`/auth/${role}`);
  };

  return (
    <div className={styles.container}>
      <div className={styles.hero}>
        <span className={styles.badge}>EMERGENCY ACCIDENT RESPONSE NETWORK</span>
        <h1 className={styles.heading}>Select Your Account Role</h1>
        <p className={styles.subheading}>
          ResQnow connects drivers, emergency ambulance responders, and hospitals in real time to save lives during critical road accidents.
        </p>
      </div>

      <div className={styles.grid}>
        {/* User Card */}
        <div className={styles.roleCard} onClick={() => handleRoleSelect('user')}>
          <div className={styles.iconWrapper}>
            <User size={36} />
          </div>
          <h2 className={styles.roleTitle}>User / Driver</h2>
          <p className={styles.roleDesc}>
            Automatic crash detection telemetry, emergency contact alerts, and instant victim emergency response.
          </p>
          <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-orange)', fontWeight: '700' }}>
            Enter User Portal <ArrowRight size={18} />
          </div>
        </div>

        {/* Ambulance Driver Card */}
        <div className={styles.roleCard} onClick={() => handleRoleSelect('ambulance')}>
          <div className={styles.iconWrapper}>
            <Ambulance size={36} />
          </div>
          <h2 className={styles.roleTitle}>Ambulance Driver</h2>
          <p className={styles.roleDesc}>
            Receive real-time crash location alerts, navigate turn-by-turn to victims, and view nearest hospital emergency bed availability.
          </p>
          <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-orange)', fontWeight: '700' }}>
            Enter Ambulance Portal <ArrowRight size={18} />
          </div>
        </div>

        {/* Hospital Card */}
        <div className={styles.roleCard} onClick={() => handleRoleSelect('hospital')}>
          <div className={styles.iconWrapper}>
            <Building2 size={36} />
          </div>
          <h2 className={styles.roleTitle}>Hospital ER Bay</h2>
          <p className={styles.roleDesc}>
            Track incoming trauma patients, manage real-time emergency bed capacity, and prepare ER bays ahead of ETA.
          </p>
          <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-orange)', fontWeight: '700' }}>
            Enter Hospital Portal <ArrowRight size={18} />
          </div>
        </div>
      </div>

      {/* Project Credits */}
      <p className={styles.credits}>
        Designed &amp; Developed by Samuel Joshua, Jaffer Hameed, Kishan Kumar &amp; Vaibhav
      </p>
    </div>
  );
};
