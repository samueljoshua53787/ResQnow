/**
 * ============================================================
 * ResQnow Telemetry & Log Store - MongoDB Initialization
 * Database: resqnow_telemetry
 * ============================================================
 */

db = db.getSiblingDB('resqnow_telemetry');

// 1. Telemetry Logs Collection (High-frequency sensor stream)
db.createCollection('telemetrylogs');
db.telemetrylogs.createIndex({ sessionId: 1, timestamp: -1 });
db.telemetrylogs.createIndex({ userId: 1, timestamp: -1 });

// 2. Driving Sessions Collection
db.createCollection('drivingsessions');
db.drivingsessions.createIndex({ sessionId: 1 }, { unique: true });
db.drivingsessions.createIndex({ userId: 1, isActive: 1 });

// 3. Crash Events Collection
db.createCollection('crashevents');
db.crashevents.createIndex({ incidentId: 1 });
db.crashevents.createIndex({ userId: 1, timestamp: -1 });

// 4. Notification Logs Collection
db.createCollection('notificationlogs');
db.notificationlogs.createIndex({ userId: 1, createdAt: -1 });

print("✅ ResQnow MongoDB collections and indexes created successfully!");
