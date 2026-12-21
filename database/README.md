# 🗄️ ResQnow Database Architecture & Schemas

ResQnow utilizes a hybrid dual-database architecture optimized for both strict relational transactional consistency (Emergency Incidents, Users, Hospitals, Ambulances) and high-frequency time-series document streaming (Vehicle Telemetry, Driving Sessions, Crash Acceleration Snapshots).

---

## 📁 Directory Structure

```
ResQnow/
├── frontend/    # React + Vite Client Application
├── backend/     # Node.js + Express API & Socket Server
└── database/    # Database Schemas, Seeds & Migration Scripts
    ├── schema.sql       # MySQL Database DDL & Seed Data
    ├── mongo_init.js    # MongoDB Initialization & Indexing
    ├── seed.js          # Node.js Seeder Script
    └── README.md        # Database Documentation
```

---

## 🐬 1. MySQL Relational Database (`resqnow_db`)

The relational database handles core application domain models, user authentication, role-based profiles, emergency contacts, and active incident dispatch states.

### Tables Overview

| Table Name | Description | Key Fields |
|---|---|---|
| `users` | Registered App Users, Drivers, Hospital Staff | `id`, `email`, `role`, `password_hash`, `is_verified` |
| `ambulance_drivers` | Drivers linked to user account & vehicle details | `id`, `user_id`, `license_no`, `vehicle_no`, `vehicle_type` |
| `hospitals` | Hospital units & bed availability tracker | `id`, `name`, `address`, `contact_no`, `bed_capacity`, `available_beds`, `lat`, `lng` |
| `emergency_contacts` | SOS Contact list per user | `id`, `user_id`, `name`, `phone`, `relationship` |
| `otp_verifications` | Email OTP tokens for auth & password reset | `id`, `email`, `otp_hash`, `purpose`, `expires_at` |
| `emergency_incidents` | Triggered Crash / SOS Emergency Records | `id`, `user_id`, `ambulance_id`, `hospital_id`, `status`, `lat`, `lng` |
| `refresh_tokens` | JWT Refresh Tokens | `id`, `user_id`, `token_hash`, `expires_at` |

---

## 🍃 2. MongoDB Document Store (`resqnow_telemetry`)

MongoDB stores unstructured telemetry streams and high-frequency sensor readings captured during driving sessions.

### Collections Overview

1. **`telemetrylogs`**: Real-time GPS coordinates, speed, 3-axis Accelerometer (`x`, `y`, `z`, `mag`) & Gyroscope data.
2. **`drivingsessions`**: Driving session metadata, start/end timestamps, and route polyline waypoints.
3. **`crashevents`**: High-g acceleration freeze snapshots recorded upon crash impact detection.
4. **`notificationlogs`**: History of SMS, Email, and Push notification dispatch events.

---

## 🚀 How to Initialize Database

### Automatic Fallback (Zero Config)
If MySQL or MongoDB are not running on your system, the ResQnow backend automatically activates its built-in **In-Memory Relational Engine & Fallback Document Log Engine**. You can run the app directly without installing external databases!

### Manual Setup (Production / Local DB)

#### MySQL
```bash
mysql -u root -p < database/schema.sql
```

#### MongoDB
```bash
mongosh resqnow_telemetry database/mongo_init.js
```

#### Node Seeder Script
```bash
node database/seed.js
```
