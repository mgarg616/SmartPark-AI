# SmartPark AI — Complete Technology Stack & Architecture Documentation

## 1. System Overview

**SmartPark AI** is an intelligent, full-stack geospatial smart parking discovery and occupancy prediction platform. It combines real-world OpenStreetMap (OSM) spatial discovery, verified Indian municipal and transit tariff pricing (in INR), verified mass-transit (Metro) walking-proximity calculations, and 4 trained Scikit-Learn machine learning models evaluated on the project's official baseline dataset.

---

## 2. Technology Stack & Component Directory

| Layer | Technology | Version | Purpose in SmartPark AI | Primary File Paths |
|---|---|---|---|---|
| **Frontend Framework** | React (JSX) | 19.2.4 | Single Page Application (SPA), state management, interactive UI | `frontend/src/App.jsx`, `frontend/src/main.jsx` |
| **Frontend Build Tool** | Vite | 8.3.4 | Ultra-fast HMR dev server & Rolldown/ESBuild production bundler | `frontend/vite.config.js`, `frontend/package.json` |
| **Styling & Theme** | CSS3 Custom Properties | Native | Dark-theme custom responsive design system | `frontend/src/index.css`, `frontend/src/App.css` |
| **Icons & UI Glyphs** | Lucide React | 1.16.0 | Vector UI icons (navigation, markers, stats, charts) | `frontend/node_modules/lucide-react/` |
| **Interactive Map** | React-Leaflet + Leaflet | 5.0.0 / 1.9.4 | Geospatial interactive map canvas, custom DivIcons, radius circle | `frontend/src/components/MapContainer.jsx` |
| **Map Tile Provider** | OpenStreetMap (OSM) | Standard | Free, open-source cartographic raster tiles (`tile.openstreetmap.org`) | Referenced in `frontend/src/components/MapContainer.jsx` |
| **Geocoding Service** | OSM Nominatim API | Public v2 | Address, landmark, and university location search with offline fallback | `backend/app/services/discovery_service.py` |
| **Real-world Parking Discovery** | OSM Overpass QL API | Public Interpreter | Real-time spatial query for `amenity=parking` bounding box nodes/ways | `backend/app/services/discovery_service.py` |
| **Backend Framework** | FastAPI | 0.143.2 | High-performance Python async REST API server with OpenAPI docs | `backend/app/main.py`, `backend/app/api/api.py` |
| **ASGI Server** | Uvicorn | 0.54.0 | Lightning-fast ASGI web server hosting FastAPI | Terminal run command |
| **Data Validation & Schemas** | Pydantic | 2.14.1 | Strict request/response data contracts, type enforcement, enums | `backend/app/models/schemas.py` |
| **Pricing Engine** | Python Custom Service | 1.2.0 | Location-specific verified municipal/operator tariffs & demo estimates | `backend/app/services/pricing_service.py`, `backend/data/pricing_config.json` |
| **Metro Transit Engine** | Python Haversine Service | 1.1.0 | Real walking-distance & duration to verified Indian metro stations | `backend/app/services/metro_service.py`, `backend/data/metro_stations.json` |
| **Machine Learning Core** | Scikit-Learn | 1.9.1 | Supervised classifier & regressor pipelines (Random Forest & Gradient Boosting) | `backend/ml/train_models.py`, `backend/app/services/ml_service.py` |
| **Numerical & Tabular** | NumPy & Pandas | 2.5.4 / 3.0.6 | Array math, cyclical time feature engineering, dataframe processing | `backend/ml/train_models.py` |
| **Model Persistence** | Joblib | 1.6.0 | Binary serialization of trained Scikit-Learn pipelines | `backend/ml/saved_models/*.joblib` |
| **Storage / Database** | Flat-file CSV & JSON | Native | Self-contained zero-dependency data store (approved research dataset) | `smartpark_synthetic_dataset.csv`, `backend/data/*.json` |
| **Automated Testing** | Pytest + Starlette TestClient | 9.1.1 / 0.28.1 | Automated unit and integration test suite (21 passing tests) | `backend/tests/test_*.py` |

---

## 3. Architecture & Data Flow

```
[User Browser]
      │
      ├── (1) Enter Landmark / Address or Click "My Location"
      │
[React 19 Frontend]
      │
      ├── (2) GET /api/discovery/geocode?query=...
      │         └── Calls OpenStreetMap Nominatim (with zero-downtime offline dictionary fallback)
      │
      ├── (3) POST /api/recommendations (lat, lon, radius, vehicle_type, sort_by)
      │         ├── Overpass QL discovers mapped OSM facilities in radius
      │         ├── Baseline monitored facilities loaded from research registry
      │         ├── PricingService enriches verified tariffs (NDMC, DMRC, MCD, DDA) or municipal estimates
      │         ├── MetroService computes verified walking distance to nearest metro station
      │         ├── VehicleService assesses clearance & bay suitability (4XL, 7-seater, Scooter, Bike)
      │         └── MLService executes trained Scikit-Learn pipeline for monitored facilities
      │
      ├── (4) GET /api/analytics/availability-graph (lat, lon, radius, hour, vehicle_type)
      │         └── Returns multi-facility comparison bars + 24-hr diurnal occupancy profile
      │
      └── (5) Leaflet Map updates camera smoothly via map.flyTo([lat, lon], 13)
```

---

## 4. Setup & Running Instructions

### Prerequisites
- Python 3.10+ (Current workspace tested on Python 3.14.8)
- Node.js 18+ (Current workspace tested on Node.js v24.14.0)

### Terminal 1 — Backend API Server
```powershell
# From the root workspace folder:
$env:PYTHONPATH="backend"; python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```
- API Documentation (Swagger UI): `http://localhost:8000/api/docs`
- Redoc Documentation: `http://localhost:8000/api/redoc`

### Terminal 2 — Frontend Development Server
```powershell
# Enter the frontend folder first:
cd frontend
npm run dev
```
- Local Application: `http://localhost:5173/`

### Running Backend Tests
```powershell
$env:PYTHONPATH="backend"; python -m pytest backend/tests/ -v
```
