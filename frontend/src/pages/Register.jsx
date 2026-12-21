import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import styles from './AuthForm.module.css';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { AlertBanner } from '../components/AlertBanner';
import { registerUser, verifyOtp } from '../services/authService';

export const Register = () => {
  const { role = 'user' } = useParams();
  const navigate = useNavigate();

  // Core Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Ambulance Driver Fields
  const [licenseNo, setLicenseNo] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [vehicleType, setVehicleType] = useState('Standard ALS Ambulance');
  const [baseLocation, setBaseLocation] = useState('Bangalore Central Depot');

  // Hospital Fields
  const [hospitalName, setHospitalName] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [address, setAddress] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [bedCapacity, setBedCapacity] = useState('30');
  const [availableBeds, setAvailableBeds] = useState('10');

  // OTP Verification Step State
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtp, setDevOtp] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        name,
        email,
        password,
        role,
        ...(role === 'ambulance' ? { licenseNo, vehicleNo, vehicleType, baseLocation } : {}),
        ...(role === 'hospital' ? { hospitalName, registrationNo, address, contactNo, bedCapacity: parseInt(bedCapacity, 10), availableBeds: parseInt(availableBeds, 10) } : {})
      };

      const res = await registerUser(payload);
      if (res.success) {
        setIsOtpStep(true);
        if (res.otpPreview) {
          setDevOtp(res.otpPreview);
          setOtpCode(res.otpPreview);
        }
        setSuccessMsg(res.message || 'Verification OTP sent to your email.');
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await verifyOtp(email, otpCode, 'email_verification');
      if (res.success) {
        setSuccessMsg('Account verified successfully! Redirecting to login...');
        setTimeout(() => {
          navigate(`/auth/${role}`);
        }, 1500);
      }
    } catch (err) {
      setError(err.message || 'Invalid verification OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authContainer}>
      <div className={styles.authCard}>
        <h1 className={styles.roleTitle}>Create {role} Account</h1>
        <p className={styles.subTitle}>Register for ResQnow emergency platform</p>

        {error && <AlertBanner type="danger" message={error} />}
        {successMsg && <AlertBanner type="success" message={successMsg} />}

        {!isOtpStep ? (
          <form className={styles.form} onSubmit={handleRegisterSubmit}>
            {/* Core Registration Fields */}
            <Input label="Full Name" type="text" placeholder="John Doe" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input label="Email Address" type="email" placeholder="john@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input label="New Password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <Input label="Confirm Password" type="password" placeholder="••••••••" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />

            {/* Ambulance Driver Extra Fields */}
            {role === 'ambulance' && (
              <>
                <Input label="Driver License Number" type="text" placeholder="KA-01-2024001928" value={licenseNo} onChange={(e) => setLicenseNo(e.target.value)} required />
                <Input label="Vehicle Registration Number" type="text" placeholder="KA-04-AMB-1080" value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} required />
                <Input label="Vehicle Type" type="text" placeholder="Advanced Life Support (ALS)" value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} required />
                <Input label="Base / Depot Location" type="text" placeholder="HAL Airport Road Depot, Bangalore" value={baseLocation} onChange={(e) => setBaseLocation(e.target.value)} required />
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  * License verification documents will be uploaded for admin approval (Default state: Unverified until approved).
                </div>
              </>
            )}

            {/* Hospital Extra Fields */}
            {role === 'hospital' && (
              <>
                <Input label="Hospital Name" type="text" placeholder="Manipal Hospital" value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} required />
                <Input label="Registration / License Number" type="text" placeholder="HOSP-BLR-8819" value={registrationNo} onChange={(e) => setRegistrationNo(e.target.value)} required />
                <Input label="Hospital Address" type="text" placeholder="98, HAL Old Airport Rd, Bengaluru" value={address} onChange={(e) => setAddress(e.target.value)} required />
                <Input label="Emergency Contact Number" type="text" placeholder="+91 80 2502 4444" value={contactNo} onChange={(e) => setContactNo(e.target.value)} required />
                <div style={{ display: 'flex', gap: '12px' }}>
                  <Input label="Total Bed Capacity" type="number" value={bedCapacity} onChange={(e) => setBedCapacity(e.target.value)} required />
                  <Input label="Available ER Beds" type="number" value={availableBeds} onChange={(e) => setAvailableBeds(e.target.value)} required />
                </div>
              </>
            )}

            <Button variant="primary" type="submit" size="large" fullWidth disabled={loading}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </Button>

            <div className={styles.switchLink}>
              Already have an account? <Link to={`/auth/${role}`}>Login</Link>
            </div>
          </form>
        ) : (
          /* OTP Verification Step */
          <form className={styles.form} onSubmit={handleVerifyOtpSubmit}>
            <AlertBanner type="info" message={`Verification OTP code was sent to ${email}`} />
            {devOtp && (
              <AlertBanner
                type="info"
                message={`🔑 [Dev Mode OTP]: ${devOtp} (Entered automatically or copy-paste)`}
              />
            )}
            <Input
              label="Enter Email Verification OTP"
              type="text"
              placeholder="6-digit code"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              required
            />
            <Button variant="primary" type="submit" size="large" fullWidth disabled={loading}>
              {loading ? 'Verifying...' : 'Verify OTP & Complete Setup'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
