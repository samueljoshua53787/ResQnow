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

const contactsValidator = validate([
  body('contacts').isArray({ min: 4, max: 4 }).withMessage('Exactly 4 emergency contacts must be provided.'),
  body('contacts.*.name').trim().notEmpty().withMessage('Contact name is required.'),
  body('contacts.*.phone').trim().notEmpty().withMessage('Contact phone number is required.'),
  body('contacts.*.relationship').trim().notEmpty().withMessage('Contact relationship is required.')
]);

const triggerEmergencyValidator = validate([
  body('lat').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude is required.'),
  body('lng').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude is required.'),
  body('speedBefore').isFloat({ min: 0 }).withMessage('Valid speed value is required.'),
  body('impactMagnitude').isFloat({ min: 0 }).withMessage('Valid impact magnitude is required.')
]);

module.exports = {
  contactsValidator,
  triggerEmergencyValidator
};
