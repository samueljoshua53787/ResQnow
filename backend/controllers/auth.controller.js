const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { query } = require('../config/db.mysql');
const { createOtpRecord, verifyOtp } = require('../services/otpService');
const { sendEmail } = require('../services/emailService');
const logger = require('../utils/logger');

const generateTokens = (user) => {
  const payload = { id: user.id, email: user.email, role: user.role };
  const accessToken = jwt.sign(payload, config.JWT_SECRET, { expiresIn: config.JWT_EXPIRES_IN });
  const refreshToken = jwt.sign(payload, config.REFRESH_TOKEN_SECRET, { expiresIn: config.REFRESH_TOKEN_EXPIRES_IN });
  return { accessToken, refreshToken };
};

/**
 * Register User, Ambulance Driver, or Hospital
 */
const register = async (req, res) => {
  const { name, email, password, role, ...extraFields } = req.body;

  // Check if email already exists
  const existingUsers = await query(`SELECT id FROM users WHERE email = ?`, [email]);
  if (existingUsers.length > 0) {
    return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
  }

  // Hash password
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  // Default is_verified logic (ambulance driver starts as unverified pending admin approval)
  const isVerifiedDefault = role === 'ambulance' ? false : false; // verification required via OTP first

  // Insert user core record
  const result = await query(
    `INSERT INTO users (name, email, password_hash, role, is_verified) VALUES (?, ?, ?, ?, ?)`,
    [name, email, passwordHash, role, isVerifiedDefault]
  );
  const userId = result.insertId;

  // Role-specific secondary profile creation
  if (role === 'ambulance') {
    const { licenseNo, vehicleNo, vehicleType, baseLocation } = extraFields;
    await query(
      `INSERT INTO ambulance_drivers (user_id, license_no, vehicle_no, vehicle_type, base_location, is_verified)
       VALUES (?, ?, ?, ?, ?, FALSE)`,
      [userId, licenseNo || 'PENDING', vehicleNo || 'PENDING', vehicleType || 'Standard ALS', baseLocation || 'Bangalore Depot']
    );
  } else if (role === 'hospital') {
    const { hospitalName, registrationNo, address, contactNo, bedCapacity, availableBeds } = extraFields;
    await query(
      `INSERT INTO hospitals (user_id, name, registration_no, address, contact_no, bed_capacity, available_beds)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, hospitalName || name, registrationNo || 'REG-PENDING', address || 'Bangalore', contactNo || '108', bedCapacity || 20, availableBeds || 5]
    );
  }

  // Generate Email Verification OTP
  const otp = await createOtpRecord(email, userId, 'email_verification');
  await sendEmail({
    to: email,
    subject: 'ResQnow Account Verification Code',
    text: `Welcome to ResQnow. Your email verification code is: ${otp}`
  });

  return res.status(201).json({
    success: true,
    message: 'Registration successful! Verification OTP sent to your email.',
    otpPreview: process.env.NODE_ENV === 'development' ? otp : undefined,
    data: { userId, email, role, requiresOtp: true }
  });
};

/**
 * Send OTP Step
 */
const sendOtp = async (req, res) => {
  const { email, purpose = 'login' } = req.body;
  const otp = await createOtpRecord(email, null, purpose);
  
  await sendEmail({
    to: email,
    subject: `ResQnow OTP Code (${purpose})`,
    text: `Your ResQnow verification code is: ${otp}`
  });

  return res.json({
    success: true,
    message: 'OTP code dispatched successfully.',
    otpPreview: process.env.NODE_ENV === 'development' ? otp : undefined
  });
};

/**
 * Verify OTP Step
 */
const verifyOtpHandler = async (req, res) => {
  const { email, otp, purpose = 'email_verification' } = req.body;

  const result = await verifyOtp(email, otp, purpose);
  if (!result.valid) {
    return res.status(400).json({ success: false, message: result.message });
  }

  // If verifying email, update user is_verified
  await query(`UPDATE users SET is_verified = TRUE WHERE email = ?`, [email]);

  return res.json({
    success: true,
    message: 'OTP verified successfully!'
  });
};

/**
 * Login Controller (Role-Scoped)
 */
const login = async (req, res) => {
  const { email, password, role, otp } = req.body;

  // Find user by email and role
  const users = await query(`SELECT * FROM users WHERE email = ? AND role = ?`, [email, role]);
  if (!users || users.length === 0) {
    return res.status(401).json({ success: false, message: `No ${role} account found with email ${email}.` });
  }

  const user = users[0];

  // Verify password
  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    return res.status(401).json({ success: false, message: 'Invalid password credential.' });
  }

  // If OTP provided, verify it as well
  if (otp) {
    const otpRes = await verifyOtp(email, otp, 'login');
    if (!otpRes.valid) {
      return res.status(400).json({ success: false, message: otpRes.message });
    }
  }

  // Fetch driver/hospital profile details if applicable
  let extraProfile = {};
  if (role === 'ambulance') {
    const drivers = await query(`SELECT * FROM ambulance_drivers WHERE user_id = ?`, [user.id]);
    if (drivers.length > 0) extraProfile = drivers[0];
  } else if (role === 'hospital') {
    const hospitals = await query(`SELECT * FROM hospitals WHERE user_id = ?`, [user.id]);
    if (hospitals.length > 0) extraProfile = hospitals[0];
  }

  const tokens = generateTokens(user);

  return res.json({
    success: true,
    message: 'Login successful!',
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: Boolean(user.is_verified),
      profile: extraProfile
    },
    tokens
  });
};

/**
 * Forgot Password (Request Reset OTP)
 */
const forgotPassword = async (req, res) => {
  const { email } = req.body;
  const users = await query(`SELECT id FROM users WHERE email = ?`, [email]);
  if (users.length === 0) {
    return res.status(404).json({ success: false, message: 'User with this email does not exist.' });
  }

  const otp = await createOtpRecord(email, users[0].id, 'password_reset');
  await sendEmail({
    to: email,
    subject: 'ResQnow Password Reset OTP',
    text: `Your password reset code is: ${otp}`
  });

  return res.json({
    success: true,
    message: 'Password reset OTP sent to email.',
    otpPreview: process.env.NODE_ENV === 'development' ? otp : undefined
  });
};

/**
 * Reset Password with OTP
 */
const resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;
  const otpRes = await verifyOtp(email, otp, 'password_reset');
  if (!otpRes.valid) {
    return res.status(400).json({ success: false, message: otpRes.message });
  }

  const salt = await bcrypt.genSalt(10);
  const newHash = await bcrypt.hash(newPassword, salt);

  await query(`UPDATE users SET password_hash = ? WHERE email = ?`, [newHash, email]);

  return res.json({
    success: true,
    message: 'Password reset successfully! Please login with your new password.'
  });
};

/**
 * Refresh Token
 */
const refreshToken = async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(401).json({ success: false, message: 'Refresh token required.' });

  try {
    const decoded = jwt.verify(token, config.REFRESH_TOKEN_SECRET);
    const users = await query(`SELECT * FROM users WHERE id = ?`, [decoded.id]);
    if (users.length === 0) return res.status(401).json({ success: false, message: 'User not found.' });

    const tokens = generateTokens(users[0]);
    return res.json({ success: true, ...tokens });
  } catch (err) {
    return res.status(403).json({ success: false, message: 'Invalid or expired refresh token.' });
  }
};

module.exports = {
  register,
  sendOtp,
  verifyOtpHandler,
  login,
  forgotPassword,
  resetPassword,
  refreshToken
};
