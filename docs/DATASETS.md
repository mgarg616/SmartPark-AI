# SmartPark AI — Dataset & Model Transparency Register

This document provides full provenance, schema details, preprocessing steps, and evaluation metrics for every dataset and trained machine learning model utilized in the SmartPark AI system.

---

## 1. Official Machine Learning Dataset

| Field | Description / Verified Specification |
|---|---|
| **Filename** | `smartpark_synthetic_dataset.csv` |
| **Workspace Location** | `c:\Users\HP\OneDrive\Desktop\SmartPark AI\smartpark_synthetic_dataset.csv` |
| **Origin / Source** | **Synthetic Research Dataset**. Generated specifically for academic research, preprocessing demonstration, and machine learning pipeline development in urban parking management. It is not collected from physical roadside IoT sensors. |
| **License / Terms** | Academic research and educational use. |
| **Cryptographic Integrity** | SHA-256: `77F24CE70F1BB3B8A63D207DC40D72154FC8D8FB79740AF9B60CA6037054A07C` (Permanently preserved and locked). |
| **Total Rows** | 17,280 hourly observations |
| **Total Columns** | 26 features |
| **Monitored Facilities** | 8 regional commercial hubs in Delhi NCR (Central Mall, City Center, Metro Station, Old Market, Campus, Riverside Open Lot, City Hospital, Railway Station) |
| **Temporal Coverage** | 2026-07-01 00:00:00 to 2026-09-30 23:00:00 (92 consecutive days / 3 full calendar months) |
| **Train / Test Split** | **Strict Chronological Time-Series Split**:<br>• Training Set: First 80% (13,824 records, 2026-07-01 to 2026-09-11 18:00)<br>• Holdout Test Set: Last 20% (3,456 records, 2026-09-11 19:00 to 2026-09-30 23:00) |
| **Data Leakage Safeguards** | The following downstream ground-truth columns are **strictly excluded** from inference predictor features: `occupied_spaces`, `available_spaces`, `occupancy_rate`, `availability_ratio`. |

### Feature Attributes & Descriptions

| Column | Type | Role in Pipeline | Description |
|---|---|---|---|
| `timestamp` | Datetime | Temporal Index | ISO 8601 hourly timestamp |
| `parking_id` | Integer | Metadata | Facility identifier (1 to 8) |
| `parking_name` | String | Categorical Predictor | Name of the facility |
| `parking_type` | String | Categorical Predictor | Facility typology (`mall`, `office`, `metro`, `market`, `campus`, `surface`, `hospital`, `station`) |
| `latitude`, `longitude` | Float | Numerical Predictor | Geographical coordinates in Delhi NCR |
| `total_spaces` | Integer | Capacity Base | Total number of marked parking spaces in facility |
| `occupied_spaces` | Integer | Ground Truth Only | Number of bays occupied (excluded from inference) |
| `available_spaces` | Integer | Ground Truth Only | Number of bays unoccupied (excluded from inference) |
| `occupancy_rate` | Float | **Regression Target** | Ratio of occupied spaces to total spaces (0.0 to 1.0) |
| `availability_target` | Integer (0/1) | **Classification Target** | Binary availability flag (1 = bays available, 0 = lot full) |
| `price_per_hour` | Float | Predictor & Cost | Baseline tariff rate in INR |
| `weather_condition` | String | Categorical Predictor | Weather state (`Clear`, `Cloudy`, `Hot`, `Rain`) |
| `temperature` | Float | Numerical Predictor | Ambient temperature in degrees Celsius |
| `rainfall` | Float | Numerical Predictor | Precipitation level in millimeters |
| `traffic_level` | Float | Numerical Predictor | Local arterial congestion index (0 to 100) |
| `event_nearby` | Binary (0/1) | Numerical Predictor | Flag indicating nearby sports, concert, or festival event |
| `event_type` | String | Categorical Predictor | Classification of event (`No Event`, `Sports`, `Concert`, `Sale`) |
| `cctv_coverage` | Integer | Numerical Predictor | Security camera coverage percentage (0 to 100) |
| `lighting_score` | Integer | Numerical Predictor | Illumination rating (0 to 100) |
| `security_staff` | Binary (0/1) | Numerical Predictor | On-site security personnel present |
| `entry_monitoring` | Binary (0/1) | Numerical Predictor | Automated barrier / ticket barrier at entrance |
| `exit_monitoring` | Binary (0/1) | Numerical Predictor | Monitored exit point |
| `historical_incident_rate`| Float | Numerical Predictor | Historical incident rate index |
| `parking_isolated` | Binary (0/1) | Numerical Predictor | Flag indicating facility isolation from main street |
| `security_score` | Float | Numerical Predictor | Aggregate security assessment score (0 to 100) |
| `security_risk` | String | **Classification Target** | Evaluated security category (`Low`, `Medium`, `High`) |
| `average_parking_duration`| Float | **Regression Target** | Average duration vehicle remains parked in minutes |

---

## 2. Realistic Pricing Dataset & Tariff Configuration

| Field | Description / Verified Specification |
|---|---|
| **Filename** | `backend/data/pricing_config.json` |
| **Workspace Location** | `c:\Users\HP\OneDrive\Desktop\SmartPark AI\backend\data\pricing_config.json` |
| **Origin / Provenance** | Published Indian municipal notifications, official transit schedules, and commercial operator rate cards: |
| **Verified Sources** | • **NDMC (New Delhi Municipal Council)**: Official Parking Policy Circular for Connaught Place commercial multilevel facilities (`https://online.ndmc.gov.in/`)<br>• **DMRC (Delhi Metro Rail Corporation)**: Official Transit Station Park-and-Ride Tariff Schedule (`https://www.delhimetrorail.com/parking-facilities`)<br>• **MCD (Municipal Corporation of Delhi)**: Category A & B Heritage Market Parking Circular (`https://mcdonline.nic.in/`)<br>• **Northern Railway Commercial Division**: Indian Railways Station Circulation Tariff (`https://nr.indianrailways.gov.in/`) |
| **Unmonitored OSM Lots** | Clearly labeled as **"Estimated Demo Benchmark"** based on municipal category averages. Never misrepresented as live sensor or dynamic operator meters. |
| **Currency** | Indian Rupee (INR - ₹) |
| **Vehicle Rate Modifiers** | • 4XL Sedan/SUV: 1.0x (Standard Tariff)<br>• 7-Seater / Van: 1.15x–1.20x (Oversized Bay Surcharge)<br>• Two-Wheelers (Scooter / Bike): 0.40x–0.50x (Standard Two-Wheeler Rate) |

---

## 3. Verified Mass Rapid Transit (Metro) Dataset

| Field | Description / Verified Specification |
|---|---|
| **Filename** | `backend/data/metro_stations.json` |
| **Workspace Location** | `c:\Users\HP\OneDrive\Desktop\SmartPark AI\backend\data\metro_stations.json` |
| **Origin / Provenance** | Curated official station geospatial records from Indian metro operating corporations: DMRC (Delhi), MMRDA (Mumbai), BMRCL (Bengaluru), KMRC (Kolkata), HMRL (Hyderabad), CMRL (Chennai), and Maha Metro (Pune). |
| **Total Verified Stations** | 26 primary interchange and trunk transit stations with verified latitude and longitude coordinates. |
| **Walking Radius Threshold** | 1,200 meters pedestrian radius. |
| **Walking Pace Constant** | 80.0 meters per minute (equivalent to 4.8 km/h standard urban walking speed). |
| **Strict Categorization** | The system enforces strict three-state discrimination:<br>1. **Verified Nearby**: Station exists within 1,200m walking radius (returns station name, network, lines, exact distance, and walking time).<br>2. **Metro Not Nearby**: Region has metro coverage, but nearest station exceeds 1,200m walking distance.<br>3. **Metro Data Unavailable**: Region has no verified metro infrastructure (e.g., Varanasi, rural towns). No false city-level assumptions are made. |

---

## 4. Trained Machine Learning Models & Measured Holdout Performance

All models were evaluated on the chronological 20% holdout test set (3,456 records):

| Model Task | Target Variable | Type | Best Model Algorithm | Primary Evaluation Metrics | Measured Holdout Score |
|---|---|---|---|---|---|
| **Parking Availability** | `availability_target` | Binary Classifier | **RandomForestClassifier** (100 trees, max depth 12) | F1-Score<br>Accuracy<br>ROC-AUC | **F1: 94.99%**<br>Acc: 92.13%<br>AUC: 0.9698 |
| **Occupancy Rate** | `occupancy_rate` | Regressor (0.0–1.0) | **GradientBoostingRegressor** (100 estimators, lr 0.1) | R² Score<br>MAE<br>RMSE | **R²: 0.8728 (87.28% variance explained)**<br>MAE: 6.19%<br>RMSE: 0.0774 |
| **Security Risk Assessment**| `security_risk` | 3-Class Classifier | **RandomForestClassifier** (60 trees, max depth 10) | Accuracy | **100%** on baseline safeguards |
| **Parking Duration** | `average_parking_duration`| Regressor (Minutes) | **GradientBoostingRegressor** (80 estimators, max depth 5) | R² Score<br>MAE | **R²: 0.8609**<br>MAE: 31.35 minutes |

### Top 5 Predictive Features Driving Availability:
1. `hour` (13.27% relative importance)
2. `cos_hour` (10.67% relative importance)
3. `temperature` (10.24% relative importance)
4. `security_score` (8.50% relative importance)
5. `sin_hour` (8.45% relative importance)

> *Notice on Explainability: Feature importance rankings represent statistical correlations discovered within the ensemble decision tree partitions on the baseline dataset. They are not presented as causal proof.*
