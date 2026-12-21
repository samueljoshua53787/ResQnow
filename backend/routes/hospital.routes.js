const express = require('express');
const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const hospitalController = require('../controllers/hospital.controller');
const { authenticateToken } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticateToken);
router.use(requireRole('hospital'));

router.get('/profile', asyncHandler(hospitalController.getHospitalProfile));
router.post('/beds', asyncHandler(hospitalController.updateBedCapacity));
router.get('/patients', asyncHandler(hospitalController.getIncomingPatients));

module.exports = router;
