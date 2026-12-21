const { body, validationResult } = require('express-validator');

const validate = (validations) => {
  return async (req, res, next) => {
    for (const validation of validations) {
      const result = await validation.run(req);
      if (!result.isEmpty()) break;
    }

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    return res.status(400).json({
      success: false,
      message: 'Validation failed for request parameters.',
      errors: errors.array().map(err => ({ field: err.path, message: err.msg }))
    });
  };
};

const registerValidator = validate([
  body('name').trim().notEmpty().withMessage('Full name is required.'),
  body('email').isEmail().withMessage('Please provide a valid email address.'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long.'),
  body('role').isIn(['user', 'ambulance', 'hospital']).withMessage('Invalid role specified.')
]);

const loginValidator = validate([
  body('email').isEmail().withMessage('Please provide a valid email address.'),
  body('password').notEmpty().withMessage('Password is required.'),
  body('role').isIn(['user', 'ambulance', 'hospital']).withMessage('Role is required.')
]);

const otpValidator = validate([
  body('email').isEmail().withMessage('Please provide a valid email address.')
]);

const verifyOtpValidator = validate([
  body('email').isEmail().withMessage('Please provide a valid email address.'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be a 6-digit code.')
]);

module.exports = {
  registerValidator,
  loginValidator,
  otpValidator,
  verifyOtpValidator
};
