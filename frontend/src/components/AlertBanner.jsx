import React from 'react';
import styles from './AlertBanner.module.css';
import { AlertTriangle, Info, CheckCircle2, AlertOctagon } from 'lucide-react';

export const AlertBanner = ({ type = 'info', message, actionButton, children }) => {
  const getIcon = () => {
    switch (type) {
      case 'danger':
        return <AlertOctagon size={20} />;
      case 'warning':
        return <AlertTriangle size={20} />;
      case 'success':
        return <CheckCircle2 size={20} />;
      default:
        return <Info size={20} />;
    }
  };

  return (
    <div className={`${styles.banner} ${styles[type]}`}>
      <span className={styles.icon}>{getIcon()}</span>
      <div className={styles.content}>{message || children}</div>
      {actionButton && <div>{actionButton}</div>}
    </div>
  );
};
