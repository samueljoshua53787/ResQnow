import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import styles from './AuthForm.module.css';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { AlertBanner } from '../components/AlertBanner';
import { loginUser, sendOtp } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, Mail, Lock, KeyRound } from 'lucide-react';

export const Login = () => {
  const { role = 'user' } = useParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Send OTP handler
  const handleSendOtp = async () => {
    if (!email) {
      setError('Please enter your email address first.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await sendOtp(email, 'login');
      setOtpSent(true);
      if (res.otpPreview) {
        setDevOtp(res.otpPreview);
        setOtp(res.otpPreview);
      }
      setSuccessMsg(res.message || 'OTP code dispatched to your email.');
      startOtpTimer(60);
    } catch (err) {
      setError(err.message || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const startOtpTimer = (seconds) => {
    setOtpTimer(seconds);
    const interval = setInterval(() => {
      setOtpTimer(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Login Submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await loginUser({
        email,
        password,
        role,
        otp: otpSent ? otp : undefined
      });

      if (res.success) {
        login(res.user, res.tokens);
        // Route according to role
        if (role === 'user') {
          // If first login or permissions needed, go to permissions setup
          navigate('/permissions');
        } else if (role === 'ambulance') {
          navigate('/ambulance-dashboard');
        } else if (role === 'hospital') {
          navigate('/hospital-dashboard');
        }
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authContainer}>
      <div className={styles.authCard}>
        <h1 className={styles.roleTitle}>{role.toUpperCase()} Login</h1>
        <p className={styles.subTitle}>Sign in to your ResQnow {role} portal</p>

        <div style={{ marginBottom: '20px' }}>
          <Button
            variant="secondary"
            type="button"
            fullWidth
            onClick={() => {
              const demoUser = {
                id: role === 'user' ? 101 : (role === 'ambulance' ? 102 : 103),
                name: `Demo ${role.toUpperCase()} Admin`,
                email: `demo.${role}@resqnow.org`,
                role: role,
                isVerified: true
              };
              login(demoUser, { accessToken: 'demo_token' });
              if (role === 'user') navigate('/dashboard');
              else if (role === 'ambulance') navigate('/ambulance-dashboard');
              else if (role === 'hospital') navigate('/hospital-dashboard');
            }}
          >
            ⚡ Instant {role.toUpperCase()} Demo Access
          </Button>
        </div>

        {error && <AlertBanner type="danger" message={error} />}
        {successMsg && <AlertBanner type="success" message={successMsg} />}
        {devOtp && (
          <AlertBanner
            type="info"
            message={`🔑 [Dev Mode]: OTP ${devOtp} has been auto-filled for testing!`}
          />
        )}

        <form className={styles.form} onSubmit={handleSubmit}>
          {/* 1. Email input */}
          <Input
            label="Email Address"
            type="email"
            placeholder="driver@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          {/* 2. "Send OTP" step */}
          <div className={styles.otpRow}>
            <div style={{ flex: 1 }}>
              <Input
                label="Verification OTP"
                type="text"
                placeholder={otpSent ? "Enter 6-digit OTP" : "Click Send OTP"}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                disabled={!otpSent}
              />
            </div>
            <Button
              variant="secondary"
              type="button"
              onClick={handleSendOtp}
              disabled={loading || otpTimer > 0}
              style={{ minHeight: '48px' }}
            >
              {otpTimer > 0 ? `Resend (${otpTimer}s)` : 'Send OTP'}
            </Button>
          </div>

          {/* 3. Password field */}
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {/* 4. Forgot Password link */}
          <div className={styles.forgotLink}>
            <Link to="/forgot-password">Forgot Password?</Link>
          </div>

          {/* 5. Login button */}
          <Button variant="primary" type="submit" size="large" fullWidth disabled={loading}>
            {loading ? 'Authenticating...' : 'Login'}
          </Button>

          {/* 6. Don't have account link */}
          <div className={styles.switchLink}>
            Don't have an account? <Link to={`/register/${role}`}>Create one</Link>
          </div>
        </form>
      </div>
    </div>
  );
};
