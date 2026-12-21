import React from 'react';
import styles from './Input.module.css';

export const Input = ({
  label,
  error,
  type = 'text',
  value,
  onChange,
  placeholder,
  required = false,
  className = '',
  ...props
}) => {
  return (
    <div className={styles.wrapper}>
      {label && (
        <label className={styles.label}>
          {label} {required && <span style={{ color: 'var(--accent-orange)' }}>*</span>}
        </label>
      )}
      <div className={styles.inputContainer}>
        <input
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`${styles.input} ${error ? styles.hasError : ''} ${className}`}
          required={required}
          {...props}
        />
      </div>
      {error && <span className={styles.errorMsg}>{error}</span>}
    </div>
  );
};
