const bcrypt = require('bcryptjs');
const { query } = require('../config/db.mysql');
const logger = require('../utils/logger');

/**
 * OTP Service for registration & password reset
 */
const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const createOtpRecord = async (email, userId = null, purpose = 'verification') => {
  const plainOtp = generateOtp();
  const salt = await bcrypt.genSalt(10);
  const otpHash = await bcrypt.hash(plainOtp, salt);

  // 5 minute expiry
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await query(
    `INSERT INTO otp_verifications (user_id, email, otp_hash, purpose, expires_at, used)
     VALUES (?, ?, ?, ?, ?, FALSE)`,
    [userId, email, otpHash, purpose, expiresAt]
  );

  logger.info(`Generated OTP for ${email} (Purpose: ${purpose}): ${plainOtp}`);
  return plainOtp;
};

const verifyOtp = async (email, plainOtp, purpose = 'verification') => {
  const records = await query(
    `SELECT * FROM otp_verifications WHERE email = ? AND purpose = ? AND used = FALSE ORDER BY id DESC LIMIT 1`,
    [email, purpose]
  );

  if (!records || records.length === 0) {
    return { valid: false, message: 'No active OTP request found for this email.' };
  }

  const record = records[0];

  if (new Date() > new Date(record.expires_at)) {
    return { valid: false, message: 'OTP has expired. Please request a new one.' };
  }

  const isMatch = await bcrypt.compare(plainOtp, record.otp_hash);
  if (!isMatch) {
    return { valid: false, message: 'Invalid OTP code entered.' };
  }

  // Mark OTP as used
  await query(`UPDATE otp_verifications SET used = TRUE WHERE id = ?`, [record.id]);

  return { valid: true, userId: record.user_id };
};

module.exports = {
  createOtpRecord,
  verifyOtp
};
