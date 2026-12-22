# ResQnow — Intelligent Road Accident Detection & Smart Rescue System

> **VTU Final-Year Project**  
> Real-time multi-party road accident detection, AI-assisted severity classification, ambulance dispatch, and hospital ER bay coordination.

---

## 1. Project Objective

ResQnow reduces emergency response delays after road accidents by:
1. Monitoring live vehicle telemetry (GPS speed, 3-axis accelerometer, gyroscope).
2. Detecting probable crashes automatically using a 3-factor rule-based algorithm.
3. Classifying the detected event as **Minor**, **Moderate**, or **Severe** using a single **AI Accident Severity Classification Agent** (demonstration ML model trained on synthetic data).
4. Alerting emergency contacts, nearby ambulances, and hospital ER bays in real time via Socket.IO and REST APIs.

> **Important Honesty & Safety Note:** The AI Severity Classification Agent is an **academic demonstration model trained on a synthetic dataset** (not real-world accident records). Its output is strictly advisory for dispatch prioritization and **must not** independently make medical decisions.

---

## 2. Technologies Used

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite 5, React Router DOM 6, Leaflet & React-Leaflet (OpenStreetMap), Lucide React, Socket.IO Client |
| **Backend** | Node.js, Express 4, Socket.IO 4, JWT, bcryptjs, express-validator, express-rate-limit, Nodemailer |
| **Databases** | MySQL (`mysql2`) for relational data + MongoDB (`mongoose`) for telemetry logs *(with automatic zero-config in-memory fallbacks)* |
| **AI Module** | Python (`scikit-learn`, `pandas`, `numpy`) for offline training → exported JSON parameters → zero-dependency Node.js inference |

---

## 3. Project Folder Structure

```text
ResQnow/
├── frontend/                          # React + Vite web application (Port 3000)
│   └── src/
│       ├── main.jsx                   # [Examiner #1] Frontend entry point
│       ├── App.jsx                    # [Examiner #2] Application routing & providers
│       ├── components/                # Reusable UI components
│       │   ├── AlarmOverlay.jsx       # 15s countdown crash alarm modal + AI badge
│       │   ├── AlertBanner.jsx        # Status banners
│       │   ├── Button.jsx / Card.jsx / Input.jsx
│       │   ├── MapView.jsx            # [Examiner #9] Live OpenStreetMap map
│       │   ├── Navbar.jsx             # Navigation & role switcher
│       │   ├── SensorTestPanel.jsx    # Simulator + 3 AI test scenario buttons
│       │   ├── SeverityCard.jsx       # AI severity, confidence & explanation card
│       │   └── TelemetryStrip.jsx     # Live speed, accel, gyro & crash shield HUD
│       ├── context/
│       │   ├── AuthContext.jsx        # Auth & tab-isolated role sessions
│       │   ├── DrivingSessionContext.jsx # [Examiner #6] Session, sensors, alarm & AI call
│       │   └── SocketContext.jsx      # [Examiner #7] Real-time Socket.IO connection
│       ├── hooks/                     # Sensor hooks (GPS, accelerometer, gyroscope)
│       ├── pages/
│       │   ├── RoleSelect.jsx         # Landing page (Driver / Ambulance / Hospital)
│       │   ├── Login.jsx / Register.jsx / ForgotPassword.jsx
│       │   ├── Permissions.jsx / EmergencyContacts.jsx
│       │   ├── Dashboard.jsx          # [Examiner #3] Main Driver dashboard
│       │   ├── AmbulanceDashboard.jsx # 108 Ambulance dispatch console
│       │   └── HospitalDashboard.jsx  # Hospital ER bay & triage console
│       ├── services/
│       │   ├── api.js                 # [Examiner #8] Backend REST API wrapper
│       │   ├── aiService.js           # AI severity API client + safe client fallback
│       │   ├── incidentService.js     # Emergency trigger & telemetry batch API
│       │   ├── ambulanceService.js / hospitalService.js / authService.js / userService.js
│       │   └── staticDemoApi.js       # Static GitHub Pages demo fallback
│       ├── styles/                    # Global & CSS variable definitions
│       └── utils/
│           ├── crashDetection.js      # [Examiner #4] 3-factor crash detection logic
│           ├── audioAlarm.js          # Web Audio API siren synthesizer
│           └── distanceCalc.js        # Haversine distance calculation
│
├── backend/                           # Node.js + Express + Socket.IO server (Port 5001)
│   ├── server.js                      # Backend entry point
│   ├── ai/                            # [Examiner #5] SINGLE AI MODULE
│   │   ├── index.js                   # Clean module exports
│   │   ├── severityClassifier.js      # Node.js Softmax inference + rule fallback
│   │   ├── train_model.py             # scikit-learn training & evaluation script
│   │   ├── dataset/
│   │   │   └── synthetic_accident_dataset.csv  # 600 synthetic demo samples
│   │   └── model/
│   │       └── severity_model.json    # Exported trained weights, scaler & metrics
│   ├── config/                        # Env, MySQL/Mongo connectors & thresholds
│   ├── controllers/                   # [Examiner #10] emergency, ambulance, hospital, auth, user
│   ├── middleware/                    # Auth, role check, rate limit, validators, errors
│   ├── models/mongo/                  # Mongoose schemas (telemetry, crash, session, alerts)
│   ├── routes/                        # REST routes including ai.routes.js
│   ├── services/                      # Notifications, SMS, email, OTP, routing
│   ├── sockets/                       # Socket.IO server & incidentSocket.js
│   └── utils/                         # Logger & asyncHandler
│
├── database/                          # MySQL schema.sql, mongo_init.js, seed.js
├── AI_MODULE_README.md                # Simple examiner guide for the AI module
└── README.md                          # This file
```

---

## 4. System Architecture

```mermaid
flowchart LR
    A["Driver Browser<br/>(GPS + Accel + Gyro)"] --> B["3-Factor Crash Detection<br/>crashDetection.js"]
    B -->|"Possible crash"| C["15s Countdown Alarm<br/>DrivingSessionContext.jsx"]
    B --> D["AI Severity Classification Agent<br/>POST /api/ai/classify-severity"]
    D --> E{"ML Model Available?"}
    E -->|"Yes"| F["Multinomial Logistic Regression<br/>(severity_model.json)"]
    E -->|"No"| G["Safe Rule-Based Fallback"]
    F --> H["Severity + Confidence + Explanation"]
    G --> H
    H --> I["Driver Dashboard<br/>SeverityCard.jsx"]
    C -->|"No cancel / SOS"| J["Backend Dispatch<br/>emergency.controller.js"]
    H --> J
    J --> K["MySQL / MongoDB<br/>(or In-Memory Fallback)"]
    J --> L["Socket.IO Real-Time Alerts"]
    L --> M["Ambulance Dashboard"]
    L --> N["Hospital ER Dashboard"]
```

---

## 5. Existing Accident Detection Logic

Located in `frontend/src/utils/crashDetection.js`.  
A crash is flagged **only when all 3 conditions occur together**:

1. **Pre-impact sustained speed:** Recent maximum speed `≥ 45 km/h`.
2. **Impact acceleration spike:** 3D acceleration magnitude `≥ 2.5g`.
3. **Post-impact arrest / sharp deceleration:** Current speed drops to `≤ 18 km/h` with a speed drop of `≥ 35 km/h`.

If triggered, a **15-second 3-phase alarm** starts so the driver can cancel false alarms ("I'm Safe") before automatic emergency dispatch occurs.

---

## 6. AI Accident Severity Classification Agent

ResQnow implements **only ONE AI component**: the **AI Accident Severity Classification Agent** inside `backend/ai/`.

- **Input features (4 telemetry values):**
  1. `speedBeforeKmh` — vehicle speed before impact (km/h)
  2. `accelMagnitudeG` — peak 3D acceleration spike (g-force)
  3. `speedDropKmh` — sudden drop in speed / deceleration (km/h)
  4. `tiltAngleDeg` — maximum pitch/roll angle from gyroscope (degrees)
- **Output:**
  - `severity`: `Minor`, `Moderate`, or `Severe`
  - `confidence`: probability of the predicted class as a percentage (0–100%)
  - `probabilities`: full probability breakdown for all 3 classes
  - `priorityLevel`: advisory dispatch priority (`LOW`, `MEDIUM`, `HIGH`)
  - `explanation`: short, human-readable summary citing the sensor values
  - `modelSource`: `ml_model` or `rule_fallback`

### How the AI Model Works
1. `backend/ai/train_model.py` trains a **Multinomial Logistic Regression (Softmax)** classifier with `StandardScaler` using `scikit-learn` (80/20 stratified train/test split + 5-fold cross-validation).
2. The exact scaler parameters (`mean`, `scale`), class `coefficients`, `intercept`, and metrics are exported to `backend/ai/model/severity_model.json`.
3. At runtime, `backend/ai/severityClassifier.js` loads that JSON and performs standardization (`x_scaled = (x - mean) / scale`), computes linear logits (`z = W·x_scaled + b`), and applies `softmax(z)` directly in Node.js (fast, zero extra npm dependencies, no fragile Python subprocess).
4. If the model file is missing or corrupt, `ruleBasedFallback()` runs automatically so emergency dispatch is never blocked.

For a simplified beginner-friendly walkthrough, read **[AI_MODULE_README.md](./AI_MODULE_README.md)**.

---

## 7. Dataset Details

- **Dataset file:** `backend/ai/dataset/synthetic_accident_dataset.csv`
- **Type:** **Synthetic demonstration dataset** (`isRealAccidentData: false`)
- **Size:** 600 samples total (200 `Minor`, 200 `Moderate`, 200 `Severe`), generated with a fixed seed (`42`)
- **Train / Test split:** 480 training samples / 120 held-out test samples (stratified)
- **Evaluation metrics (from `train_model.py`):**
  - Test Accuracy: **95.00%** (114 / 120)
  - 5-Fold CV Accuracy: **96.04% (± 2.02%)**
  - Confusion Matrix (`[Minor, Moderate, Severe]`): `[[39, 1, 0], [2, 37, 1], [0, 2, 38]]`

> **Academic Transparency:** This dataset is synthetically generated to demonstrate an end-to-end machine learning pipeline for a VTU project. Real-world deployment would require validated automotive crash datasets and clinical review.

---

## 8. Installation Steps

**Prerequisites:** Node.js (v18+ recommended), npm. Python 3 (`scikit-learn`, `numpy`, `pandas`) is only needed if you want to retrain the model.

```bash
# 1. Install root dependencies (optional, for running both servers together)
npm install

# 2. Install backend dependencies
cd backend
npm install

# 3. Install frontend dependencies
cd ../frontend
npm install
```

*(MySQL and MongoDB are optional for demo mode: if not running locally, the backend automatically activates built-in in-memory fallback storage pre-seeded with 3 Bengaluru hospitals.)*

---

## 9. Running the Frontend and Backend

**Option A — Two terminals (recommended for viva):**
```bash
# Terminal 1 — Backend API + Socket.IO + AI Agent (http://localhost:5001)
cd backend
npm run dev

# Terminal 2 — Frontend React + Vite UI (http://localhost:3000)
cd frontend
npm run dev
```

**Option B — Optional retrain AI model:**
```bash
python backend/ai/train_model.py
```

---

## 10. How to Test the AI Agent

1. **Via the Driver Dashboard UI:**
   - Open `http://localhost:3000`, click **Driver** (or **Enter User Portal**), and go to `/dashboard`.
   - In the **Sensor Simulator** panel, click any of the 3 buttons under **AI Severity Agent — Test Scenarios**:
     - `Test Minor (35 km/h · 2.1g)`
     - `Test Moderate (60 km/h · 3.3g)`
     - `Test Severe (95 km/h · 5.2g)`
   - Or click **Trigger 70 km/h Crash Impact (3.8g)** to watch the full flow: Crash Detection → AI Severity Card → 15s Alarm → Ambulance & Hospital Dashboards!

2. **Via REST API (PowerShell / curl):**
```bash
# Check model metadata and metrics
curl http://localhost:5001/api/ai/model-info

# Classify a Severe crash scenario
curl -X POST http://localhost:5001/api/ai/classify-severity \
  -H "Content-Type: application/json" \
  -d "{\"speedBefore\": 95, \"impactMagnitude\": 5.2, \"speedDropKmh\": 88, \"tiltAngleDeg\": 48}"
```

### Sample Test Scenarios

| Scenario | Pre-Impact Speed | Impact (g) | Speed Drop | Tilt Angle | Expected Class | Dispatch Priority |
| --- | --- | --- | --- | --- | --- | --- |
| Low-speed bump | 35 km/h | 2.1g | 20 km/h | 6° | **Minor** | LOW |
| City collision | 60 km/h | 3.3g | 46 km/h | 22° | **Moderate** | MEDIUM |
| Highway crash + tilt | 95 km/h | 5.2g | 88 km/h | 48° | **Severe** | HIGH |

---

## 11. Limitations

- The AI model is trained on a **synthetic demonstration dataset**, not real accident telemetry or medical outcomes.
- It classifies **impact severity only** — it cannot diagnose injuries or make medical decisions.
- In demo mode without MySQL/MongoDB, data is stored in memory and resets when the backend restarts.
- Hardware accelerometer/gyroscope APIs work best on mobile devices over HTTPS; desktop testing uses the built-in Sensor Simulator.
- SMS/email notifications default to console logging unless Twilio/SMTP credentials are configured in `backend/.env`.

---

## 12. Quick Examiner Navigation Guide (Viva Checklist)

| # | File | What to Explain |
| --- | --- | --- |
| 1 | `frontend/src/main.jsx` | React root mount, Leaflet CSS & global styles |
| 2 | `frontend/src/App.jsx` | Routing, role protection & context providers |
| 3 | `frontend/src/pages/Dashboard.jsx` | Driver console, telemetry HUD, AI card & simulation controls |
| 4 | `frontend/src/utils/crashDetection.js` | Existing 3-factor crash detection algorithm |
| 5 | `backend/ai/severityClassifier.js` & `train_model.py` | Single AI Accident Severity Classification Agent |
| 6 | `frontend/src/context/DrivingSessionContext.jsx` | Sensor loop, 15s alarm countdown, AI call & escalation |
| 7 | `frontend/src/context/SocketContext.jsx` | Real-time Socket.IO connection across all 3 roles |
| 8 | `frontend/src/services/api.js` | Centralized REST API client |
| 9 | `frontend/src/components/MapView.jsx` | OpenStreetMap / Leaflet visualization & live tracking |
| 10 | `backend/controllers/emergency.controller.js` | Incident creation, AI severity logging & dispatch |
