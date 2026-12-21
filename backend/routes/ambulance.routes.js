const express = require('express');
const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const ambulanceController = require('../controllers/ambulance.controller');
const { authenticateToken } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticateToken);
router.use(requireRole('ambulance'));

router.get('/profile', asyncHandler(ambulanceController.getDriverProfile));
router.get('/incidents', asyncHandler(ambulanceController.getActiveIncidents));
router.post('/accept/:incidentId', asyncHandler(ambulanceController.acceptIncident));
router.get('/hospitals', asyncHandler(ambulanceController.getRecommendedHospitals));
router.post('/notify-hospital', asyncHandler(ambulanceController.notifyHospital));

module.exports = router;
