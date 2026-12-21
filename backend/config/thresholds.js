/**
 * ResQnow System Thresholds & Configuration Constants
 */
module.exports = {
  // Crash Detection Thresholds
  SPEED_THRESHOLD_KMH: 60.0,       // Minimum speed prior to impact (km/h)
  ACCEL_SPIKE_THRESHOLD_G: 2.5,     // Minimum acceleration magnitude spike (in g force or ~24.5 m/s²)
  SPEED_DROP_WINDOW_MS: 2000,       // Window (2 sec) to evaluate rapid speed deceleration
  FINAL_SPEED_MAX_KMH: 15.0,        // Max allowed speed after sudden deceleration (~0 to 15 km/h)

  // Emergency Alarm & Escalation
  ALARM_CYCLES: 3,                  // Number of alarm sound cycles
  ALARM_CYCLE_DURATION_SEC: 10,     // Seconds per cycle (3 * 10 = 30s total)
  TOTAL_ALARM_WAIT_SEC: 30,         // Total wait before automatic escalation

  // Geofence & Dispatch Radii
  VOLUNTEER_ALERT_RADIUS_KM: 3.0,   // Radius (in km) to notify nearby volunteer users
  AMBULANCE_DISPATCH_RADIUS_KM: 10.0, // Radius to notify available ambulances

  // Default Map Coordinates (Bangalore, Karnataka, India)
  DEFAULT_MAP_CENTER: {
    lat: 12.9716,
    lng: 77.5946,
    zoom: 13
  },

  // Limits
  MAX_EMERGENCY_CONTACTS: 4
};
