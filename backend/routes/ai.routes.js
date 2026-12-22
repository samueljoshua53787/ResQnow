/**
 * ResQnow — AI Routes
 * Endpoints for the single AI Accident Severity Classification Agent.
 */
const express = require('express');
const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const { classifyAccidentSeverity, getModelInfo } = require('../ai');

// GET /api/ai/model-info — Model metadata, synthetic dataset info & accuracy metrics
router.get('/model-info', (req, res) => {
  return res.json({
    success: true,
    data: getModelInfo()
  });
});

// POST /api/ai/classify-severity — Classify an accident telemetry snapshot
router.post(
  '/classify-severity',
  asyncHandler(async (req, res) => {
    const {
      speedBefore,
      speedBeforeKmh,
      impactMagnitude,
      accelMagnitudeG,
      speedDropKmh,
      speedAfter,
      currentSpeed,
      tiltAngleDeg,
      sensorSnapshot,
      gyro
    } = req.body || {};

    const result = classifyAccidentSeverity({
      speedBefore,
      speedBeforeKmh,
      impactMagnitude,
      accelMagnitudeG,
      speedDropKmh,
      speedAfter,
      currentSpeed,
      tiltAngleDeg,
      sensorSnapshot,
      gyro
    });

    return res.json({
      success: true,
      data: result
    });
  })
);

module.exports = router;
