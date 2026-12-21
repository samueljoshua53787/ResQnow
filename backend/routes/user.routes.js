const express = require('express');
const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const userController = require('../controllers/user.controller');
const { authenticateToken } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { contactsValidator } = require('../middleware/validators/emergency.validator');

router.use(authenticateToken);

router.get('/profile', asyncHandler(userController.getProfile));
router.get('/contacts', requireRole('user'), asyncHandler(userController.getEmergencyContacts));
router.post('/contacts', requireRole('user'), contactsValidator, asyncHandler(userController.saveEmergencyContacts));

module.exports = router;
