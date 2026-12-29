# SMARTPARK AI — Complete End-to-End Smart Parking Management & Prediction System

🌐LIVE ON: https://smartpark-ai-3ty.pages.dev

[![Python 3.14](https://img.shields.io/badge/Python-3.14-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.143-009688.svg)](https://fastapi.tiangolo.com/)
[![React 19](https://img.shields.io/badge/React-19.2-61dafb.svg)](https://react.dev/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.9-F7931E.svg)](https://scikit-learn.org/)
[![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap-Overpass-7EB845.svg)](https://www.openstreetmap.org/)
[![License: Academic Research](https://img.shields.io/badge/License-Academic%20Research-lightgrey.svg)](#)

> **"Predict. Park. Proceed."**  
> SmartPark AI is a full-stack, machine learning-driven urban parking discovery and predictive management platform. It combines real-world OpenStreetMap geospatial discovery, browser geolocation, chronological time-series machine learning models, vehicle-specific suitability analysis, and multi-horizon What-If forecasting.

---

## 1. System Architecture Overview

SmartPark AI is architected in strict conformance with the approved system blueprint (`SmartPark_AI_Architecture.png`):

```mermaid
flowchart TD
    User["Driver / Admin"] --> UI["React 19 Interactive Web App"]
    UI --> DiscoveryUI["Driver Dashboard (Map, Scores, What-If)"]
    UI --> AdminUI["Admin Dashboard (Analytics & ML Registry)"]
    
    DiscoveryUI --> API["FastAPI REST Backend (:8000)"]
    AdminUI --> API
    
    API --> OSM["OpenStreetMap Overpass API & Nominatim Geocoding"]
    API --> VehService["Vehicle Suitability Engine (4XL, 7-Seater, Scooter, Bike)"]
    API --> ScoreEngine["Multi-Factor Recommendation Engine"]
    API --> MLPipeline["Statistical ML Models (Scikit-Learn)"]
    
    MLPipeline --> AvailModel["Availability Classifier (Random Forest - F1: 94.99%)"]
    MLPipeline --> OccModel["Occupancy Regressor (Gradient Boosting - R²: 87.28%, MAE: 6.19%)"]
    MLPipeline --> SecModel["Security Risk Classifier"]
    MLPipeline --> DurModel["Parking Duration Regressor"]
```

---

## 2. Cryptographic Baseline Integrity Register

Per strict project constraints, the official academic research artifacts have been verified and preserved without in-place modification:

| Artifact | File Size | SHA-256 Digest | Status |
| :--- | :--- | :--- | :--- |
| `smartpark_synthetic_dataset.csv` | 2,747,630 B | `77F24CE70F1BB3B8A63D207DC40D72154FC8D8FB79740AF9B60CA6037054A07C` | **100% Unchanged** |
| `Untitled32 (1) EDA.ipynb` | 1,720,567 B | `0B17BCBECD019F4891228E4DBFCEC64841467E536BEB9440C0AF03CA5DF687B3` | **100% Unchanged** |
| `Partial Code Implementation(Preprocessing & EDA).pdf` | 3,616,136 B | `049B1797A187B23DFB73607B97132AA138CC7D1E4351EB0E48DDB6DC273721C1` | **100% Unchanged** |
| `SmartPark_AI_Architecture.png` | 243,035 B | `55D2B86D5BFE8F683A56F47F264FF16DEE12C7064800CA18B579CD8BD6AC12BF` | **100% Unchanged** |

---

## 3. Core Capabilities & Pillars

### 3.1 Real-World Geospatial Parking Discovery
- **Browser Geolocation**: One-click "My Location" requests user GPS coordinates with fallback handling for denied permissions, timeouts, and unsupported devices.
- **Nominatim Geocoding**: Translates landmark/address queries (e.g., "Connaught Place", "India Gate", "Saket") into precise coordinates.
- **OpenStreetMap Overpass API**: Discovers genuine mapped parking lots, multi-storey garages, underground decks, and surface facilities.
- **Data State Transparency**: Clearly separates states:
  - `Live Verified`: Authenticated IoT sensor feed (labeled unavailable when no sensor API is attached).
  - `ML Prediction`: Machine learning occupancy forecast based on validated historical model.
  - `Historical`: Aggregated observation statistics.
  - `Unknown`: Mapped OSM physical facility with unknown occupancy (never falsely inventing live spaces).
  - `Demo`: Clearly labeled synthetic test scenarios.

### 3.2 Vehicle-Specific Suitability Engine
Dedicated rule-based compatibility evaluation for the four required categories:
1. **4XL car**: Full-size luxury SUV/limousine (length > 5.1m, wide bay required; flags low-clearance underground ramps as restricted).
2. **7-seater car**: Standard SUV/MUV (clearance check $\ge 2.0\text{m}$, standard car bay compatible).
3. **Scooter / Activa**: Compact two-wheeler (dedicated 2-wheeler bays, low tariff).
4. **Motorcycle / bike**: Two-wheeler (monitored entry recommended, surface quality check).

### 3.3 Statistical Machine Learning Pipeline
Trained on official `smartpark_synthetic_dataset.csv` using chronological time-based validation (80% train, 20% test holdout):
- **Availability Classifier**: Random Forest Classifier (**Accuracy: 92.13%**, **Precision: 95.09%**, **Recall: 94.88%**, **F1-Score: 94.99%**, **ROC-AUC: 0.9698**).
- **Occupancy Rate Regressor**: Gradient Boosting Regressor (**MAE: 6.19%**, **RMSE: 0.0774**, **$R^2$: 0.8728** — explains 87.28% of variance on unseen future dates).
- **Duration Regressor**: Predicts stay duration (MAE: 31.35 minutes, $R^2$: 0.8609).
- **Explainability**: Drivers ("Why this parking?") detailing peak hours, weather effects, and security ratings.

### 3.4 What-If Arrival Time Forecasting
Answers: *"If I arrive later, will there be parking?"* Computes occupancy and space estimates across **Now**, **+30m**, **+1h**, and **+2h** horizons, identifying the mathematically optimal arrival window.

---

## 4. Repository Structure

```
SmartPark AI/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── endpoints/
│   │   │   │   ├── analytics.py        # Admin overview, lots (RBAC) & availability graph
│   │   │   │   ├── auth.py             # Login, register, JWT /me, setup-admin, password reset
│   │   │   │   ├── discovery.py        # OSM Overpass & Nominatim geocoding
│   │   │   │   ├── health.py           # System diagnostics
│   │   │   │   ├── metro.py            # Nearest verified metro station lookup
│   │   │   │   ├── prediction.py       # ML inference & What-If forecast
│   │   │   │   └── recommendations.py  # Smart Parking Score engine
│   │   │   └── api.py                  # API router aggregator
│   │   ├── core/
│   │   │   └── config.py               # Environment-driven app settings & CORS
│   │   ├── models/
│   │   │   ├── auth_schemas.py         # Authentication Pydantic v2 schemas
│   │   │   └── schemas.py              # Domain Pydantic v2 schemas
│   │   ├── services/
│   │   │   ├── auth_service.py         # bcrypt hashing, JWT tokens, lockout & RBAC helpers
│   │   │   ├── discovery_service.py    # Geospatial discovery adapter
│   │   │   ├── metro_service.py        # Haversine metro proximity service
│   │   │   ├── ml_service.py           # ML model inference & what-if
│   │   │   ├── pricing_service.py      # Tariff & vehicle multiplier engine
│   │   │   ├── recommendation_service.py # Scoring & ranking
│   │   │   └── vehicle_service.py      # Vehicle suitability rules
│   │   └── main.py                     # FastAPI application entry
│   ├── data/
│   │   ├── metro_stations.json         # Verified Indian metro station coordinates
│   │   └── pricing_config.json         # Configurable municipal tariff benchmarks
│   ├── ml/
│   │   ├── saved_models/               # Serialized .joblib artifacts
│   │   └── train_models.py             # Reproducible training script
│   ├── scripts/
│   │   └── create_admin.py             # Interactive CLI to create/promote admin users
│   ├── tests/
│   │   ├── test_api.py                 # FastAPI integration & RBAC tests
│   │   ├── test_auth.py                # Auth API & security tests
│   │   ├── test_auth_direct.py         # Direct unit tests for auth & role security
│   │   ├── test_availability_graph.py  # Availability graph & metro endpoint tests
│   │   ├── test_geocoding.py           # Geocoding & fallback test matrix
│   │   ├── test_metro.py               # Metro proximity unit tests
│   │   ├── test_ml.py                  # ML pipeline unit tests
│   │   ├── test_pricing.py             # Pricing & multiplier tests
│   │   └── test_vehicle_suitability.py # Vehicle rules test suite
│   └── requirements.txt                # Python dependencies
├── docs/
│   └── DATASETS.md                     # Dataset & model provenance register
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AdminDashboard.jsx      # Admin-only analytics & ML model registry
│   │   │   ├── AvailabilityGraph.jsx   # Interactive hourly availability & diurnal chart
│   │   │   ├── Footer.jsx              # Attribution & legal notices
│   │   │   ├── LoginPage.jsx           # Sign in, register, admin setup & reset flows
│   │   │   ├── MapContainer.jsx        # Leaflet OSM map component
│   │   │   ├── Navbar.jsx              # Navigation, theme toggle & auth status
│   │   │   ├── ParkingList.jsx         # Facility cards & sort/filter
│   │   │   ├── PredictionModal.jsx     # What-If forecast & simulator
│   │   │   ├── SearchBar.jsx           # Geolocation & place search
│   │   │   └── VehicleSelector.jsx     # 4XL, 7-Seater, Scooter, Bike
│   │   ├── services/
│   │   │   └── api.js                  # Frontend API client
│   │   ├── App.jsx                     # State orchestration
│   │   ├── index.css                   # Modern design system
│   │   └── main.jsx                    # React entry point
│   └── package.json                    # Frontend dependencies
├── smartpark_synthetic_dataset.csv     # Approved Official Dataset (Locked)
├── Untitled32 (1) EDA.ipynb            # Submitted EDA Notebook (Locked)
├── Partial Code Implementation...pdf   # Submitted Report (Locked)
├── SmartPark_AI_Architecture.png       # Approved Architecture Blueprint (Locked)
├── PROJECT_AUDIT.md                    # Initial audit & gap analysis
├── MODEL_REPORT.md                     # Complete ML evaluation report
├── API_DOCUMENTATION.md                # REST API endpoints & schemas
├── README.md                           # Documentation & user guide
└── .env.example                        # Environment template
```

---

## 5. Quickstart & Launch Guide

### 5.1 Prerequisites
- **Python**: 3.14+ (64-bit)
- **Node.js**: v20+ or v24+
- **Git**

### 5.2 Step 1: Install Backend Dependencies
```bash
python -m pip install -r backend/requirements.txt
```

### 5.3 Step 2: (Optional) Retrain ML Models
The models are already trained and stored in `backend/ml/saved_models/`. To reproduce training from scratch on the official dataset:
```bash
python backend/ml/train_models.py
```

### 5.4 Step 3: Run Automated Test Suite
Execute the automated unit and integration tests (live Nominatim/Overpass checks skip automatically when offline):
```powershell
$env:PYTHONPATH="backend"
python -m pytest backend/tests -v
```

### 5.5 Step 4: Configure Environment & Create Admin Account (Optional)
Copy `.env.example` to `.env` to customize settings (never commit `.env`):
- `SMARTPARK_JWT_SECRET`: Set a strong random secret in production (if unset locally, an auto-generated key is persisted in the gitignored `backend/data/.jwt_secret`).
- `DEV_EXPOSE_RESET_TOKEN`: Defaults to `false` so password-reset tokens are never returned in HTTP responses. Set to `true` only for local offline demos without an email service.
- `CORS_ORIGINS`: Comma-separated list of allowed frontend origins (no wildcard `*` with credentials).

To create your first administrator account via CLI (stored locally in the gitignored `backend/data/users.json` with bcrypt hashes):
```bash
python backend/scripts/create_admin.py
```

### 5.6 Step 5: Start FastAPI Backend Server
```powershell
$env:PYTHONPATH="backend"
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```
- API Root: `http://127.0.0.1:8000/`
- Swagger UI Documentation: `http://127.0.0.1:8000/api/docs`

### 5.7 Step 6: Start React Frontend
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
Open your browser at `http://localhost:5173/` to use SmartPark AI.

---

## 6. Verification & Quality Checklist

- [x] **Official supplied dataset preserved** (`smartpark_synthetic_dataset.csv` SHA-256 verified)
- [x] **Submitted EDA notebook preserved** (`Untitled32 (1) EDA.ipynb` SHA-256 verified)
- [x] **Submitted report preserved** (`Partial Code Implementation...pdf` SHA-256 verified)
- [x] **Approved architecture blueprint preserved** (`SmartPark_AI_Architecture.png` SHA-256 verified)
- [x] **ML pipeline implemented with zero data-leakage** (chronological time split, target proxies excluded)
- [x] **Multi-target models evaluated against baselines** (Random Forest F1: 94.99%, Gradient Boosting R²: 87.28%)
- [x] **Real-world geospatial discovery via OpenStreetMap Overpass API & Nominatim**
- [x] **Browser geolocation API with permission handling and manual fallback**
- [x] **Four required vehicle categories supported with transparent suitability rules**
- [x] **Data states explicitly distinguished** (`Live Verified`, `ML Prediction`, `Historical`, `Unknown`, `Demo`)
- [x] **Multi-horizon What-If arrival time forecast** (Now, +30m, +1h, +2h)
- [x] **Every dashboard control functional** (no dead buttons or placeholder mockups)
- [x] **FastAPI backend with explicit CORS, input validation, backend RBAC (`require_admin`), and structured error responses**
- [x] **Authentication hardened with bcrypt hashing, account lockout (5 attempts), anti-enumeration password reset, and gated dev reset tokens**
- [x] **Automated pytest suite verified (50 tests; offline network checks skip gracefully)**
- [x] **Frontend linter clean (`oxlint`: 0 errors, 0 warnings)**
- [x] **Vite production build verified (`dist/` generated with 0 errors)**
- [x] **Zero hardcoded credentials, personal emails, or JWT secrets tracked (`users.json` & `.jwt_secret` gitignored)**
