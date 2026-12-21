const express = require('express');
const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const emergencyController = require('../controllers/emergency.controller');
const { authenticateToken } = require('../middleware/authMiddleware');
const { triggerEmergencyValidator } = require('../middleware/validators/emergency.validator');

router.use(authenticateToken);

router.post('/trigger', triggerEmergencyValidator, asyncHandler(emergencyController.triggerEmergency));
router.post('/telemetry', asyncHandler(emergencyController.logTelemetryBatch));
router.post('/resolve/:incidentId', asyncHandler(emergencyController.resolveIncident));

module.exports = router;
