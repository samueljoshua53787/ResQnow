import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import styles from './AuthForm.module.css';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { AlertBanner } from '../components/AlertBanner';
import { forgotPassword, resetPassword } from '../services/authService';

export const ForgotPassword = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: Request OTP, 2: Enter OTP & New Password

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [devOtp, setDevOtp] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await forgotPassword(email);
      if (res.success) {
        setStep(2);
        if (res.otpPreview) {
          setDevOtp(res.otpPreview);
          setOtp(res.otpPreview);
        }
        setSuccessMsg('Password reset OTP code sent to your email.');
      }
    } catch (err) {
      setError(err.message || 'Failed to send password reset OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword({ email, otp, newPassword });
      if (res.success) {
        setSuccessMsg(res.message);
        setTimeout(() => navigate('/'), 2000);
      }
    } catch (err) {
      setError(err.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authContainer}>
      <div className={styles.authCard}>
        <h1 className={styles.roleTitle}>Reset Password</h1>
        <p className={styles.subTitle}>Recover your account using OTP verification</p>

        {error && <AlertBanner type="danger" message={error} />}
        {successMsg && <AlertBanner type="success" message={successMsg} />}

        {step === 1 ? (
          <form className={styles.form} onSubmit={handleRequestOtp}>
            <Input
              label="Email Address"
              type="email"
              placeholder="your-email@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Button variant="primary" type="submit" size="large" fullWidth disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send Password Reset OTP'}
            </Button>
            <div className={styles.switchLink}>
              Remembered your password? <Link to="/">Return to Role Select</Link>
            </div>
          </form>
        ) : (
          <form className={styles.form} onSubmit={handleResetPassword}>
            {devOtp && (
              <AlertBanner
                type="info"
                message={`🔑 [Dev Mode OTP]: ${devOtp}`}
              />
            )}
            <Input
              label="Enter 6-Digit OTP"
              type="text"
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              required
            />
            <Input
              label="New Password"
              type="password"
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Input
              label="Confirm New Password"
              type="password"
              placeholder="••••••••"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              required
            />
            <Button variant="primary" type="submit" size="large" fullWidth disabled={loading}>
              {loading ? 'Updating Password...' : 'Reset Password & Login'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
