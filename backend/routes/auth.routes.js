const express = require('express');
const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const authController = require('../controllers/auth.controller');
const { authRateLimiter, otpRateLimiter } = require('../middleware/rateLimiter');
const { registerValidator, loginValidator, otpValidator, verifyOtpValidator } = require('../middleware/validators/auth.validator');

router.post('/register', authRateLimiter, registerValidator, asyncHandler(authController.register));
router.post('/send-otp', otpRateLimiter, otpValidator, asyncHandler(authController.sendOtp));
router.post('/verify-otp', verifyOtpValidator, asyncHandler(authController.verifyOtpHandler));
router.post('/login', authRateLimiter, loginValidator, asyncHandler(authController.login));
router.post('/forgot-password', otpRateLimiter, otpValidator, asyncHandler(authController.forgotPassword));
router.post('/reset-password', asyncHandler(authController.resetPassword));
router.post('/refresh-token', asyncHandler(authController.refreshToken));

module.exports = router;
