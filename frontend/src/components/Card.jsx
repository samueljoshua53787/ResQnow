import React from 'react';
import styles from './Card.module.css';

export const Card = ({ children, className = '', onClick, active = false, ...props }) => {
  const classNames = [
    styles.card,
    onClick ? styles.clickable : '',
    active ? styles.active : '',
    className
  ].filter(Boolean).join(' ');

  return (
    <div className={classNames} onClick={onClick} {...props}>
      {children}
    </div>
  );
};
