# SMARTPARK AI — REST API DOCUMENTATION

**Base URL**: `http://127.0.0.1:8000/api`  
**Interactive Swagger UI**: `http://127.0.0.1:8000/api/docs`  
**ReDoc**: `http://127.0.0.1:8000/api/redoc`  
**OpenAPI Specification**: `http://127.0.0.1:8000/api/openapi.json`  

---

## 1. System Health & Diagnostics

### `GET /health`
Verifies backend operational status, ML model availability, and dataset integrity.

#### Response `200 OK`:
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "models_loaded": true,
  "dataset_present": true,
  "active_services": [
    "GeospatialDiscovery",
    "VehicleSuitability",
    "RecommendationEngine",
    "MLInferencePipeline"
  ]
}
```

---

## 2. Geospatial Discovery & Geocoding

### `GET /discovery/nearby`
Queries OpenStreetMap Overpass API for real mapped parking facilities within a search radius around coordinates.

#### Query Parameters:
- `latitude` (float, required): Search anchor latitude (e.g. `28.6139`)
- `longitude` (float, required): Search anchor longitude (e.g. `77.2090`)
- `radius` (int, optional, default: `3000`): Search radius in meters (500 to 15000)
- `vehicle_type` (string, optional, default: `"4XL car"`): One of `["4XL car", "7-seater car", "Scooter / Activa", "Motorcycle / bike"]`

#### Response `200 OK`:
```json
{
  "success": true,
  "total_found": 8,
  "search_center": { "latitude": 28.6139, "longitude": 77.2090 },
  "search_radius_meters": 3000,
  "vehicle_type": "4XL car",
  "data_state_summary": {
    "ml_prediction": 3,
    "unknown": 5
  },
  "results": [
    {
      "id": "osm_lot_2",
      "name": "City Center Parking",
      "latitude": 28.628,
      "longitude": 77.209,
      "distance_meters": 1568.2,
      "parking_type": "office",
      "total_spaces": 180,
      "available_spaces": null,
      "occupancy_rate": null,
      "price_per_hour": 50.0,
      "fee": "unknown",
      "access": "public",
      "data_state": "ml_prediction",
      "source": "SmartPark Monitored",
      "osm_url": null,
      "verified": true,
      "suitability_score": 100.0,
      "suitability_reasons": [
        "Open surface lot provides ample turning radius and unconstrained clearance for 4XL vehicles."
      ],
      "smart_score": 86.4,
      "security_score": 79.8,
      "security_risk": "Low"
    }
  ],
  "provider": "OpenStreetMap Overpass API",
  "attribution": "© OpenStreetMap contributors (ODbL)",
  "note": null
}
```

---

### `GET /discovery/geocode`
Translates user address, landmark, college, or market queries into geographic coordinates via Nominatim.

#### Query Parameters:
- `query` (string, required): e.g. `"Connaught Place"`

#### Response `200 OK`:
```json
{
  "success": true,
  "query": "Connaught Place",
  "results": [
    {
      "display_name": "Connaught Place, New Delhi, Delhi, India",
      "latitude": 28.6315,
      "longitude": 77.2167,
      "type": "commercial",
      "importance": 0.85
    }
  ]
}
```

---

## 3. Recommendation Engine

### `POST /recommendations`
Ranks parking facilities using multi-criteria Smart Parking Scoring:
$$\text{Score} = w_{\text{avail}} \cdot S_{\text{avail}} + w_{\text{sec}} \cdot S_{\text{sec}} + w_{\text{price}} \cdot S_{\text{price}} + w_{\text{dist}} \cdot S_{\text{dist}} + w_{\text{vehicle}} \cdot S_{\text{vehicle}}$$

> **Night-Time Safety Bias**: During evening and night travel hours (19:00 to 06:00), the security criterion weight $w_{\text{sec}}$ is dynamically multiplied by $1.35\times$ (and weights re-normalized) to elevate facilities equipped with high lighting scores, 24/7 CCTV coverage, and physical security guards.

#### Request Body:
```json
{
  "user_latitude": 28.6139,
  "user_longitude": 77.2090,
  "radius_meters": 3000,
  "vehicle_type": "4XL car",
  "sort_by": "smart_score"
}
```

#### Response `200 OK`:
```json
{
  "total_candidates": 8,
  "vehicle_type": "4XL car",
  "top_recommendation": {
    "id": "osm_lot_2",
    "name": "City Center Parking",
    "distance_meters": 1568.2,
    "smart_score": 86.4,
    "suitability_score": 100.0,
    "data_state": "ml_prediction"
  },
  "ranked_places": [ ... ],
  "scoring_weights": {
    "availability": 0.35,
    "security": 0.20,
    "price": 0.15,
    "distance": 0.20,
    "vehicle_suitability": 0.10
  },
  "note": "Recommendations computed for 4XL car."
}
```

---

## 4. Machine Learning Prediction & Forecasting

### `POST /prediction/predict`
Executes real-time inference using the trained Scikit-Learn pipelines.

#### Request Body:
```json
{
  "parking_name": "Central Mall Parking",
  "parking_type": "mall",
  "latitude": 28.6315,
  "longitude": 77.2167,
  "total_spaces": 220,
  "price_per_hour": 40.0,
  "hour": 14,
  "day_of_week": 2,
  "weather_condition": "Clear",
  "temperature": 30.0,
  "event_nearby": 0
}
```

#### Response `200 OK`:
```json
{
  "parking_name": "Central Mall Parking",
  "timestamp_evaluated": "2026-10-16 00:54:00",
  "is_available": true,
  "availability_probability": 0.942,
  "predicted_occupancy_rate": 0.384,
  "predicted_occupied_spaces": 84,
  "predicted_available_spaces": 136,
  "total_spaces": 220,
  "demand_level": "LOW",
  "security_risk": "Low",
  "estimated_duration_minutes": 185.4,
  "data_state": "ml_prediction",
  "explanation": [
    {
      "factor": "Midday Regular Operations",
      "impact": "Moderate Steady Flow",
      "detail": "Standard parking duration with steady turnover."
    },
    {
      "factor": "High Security Rating",
      "impact": "Positive Safety Assurance",
      "detail": "Facility features 84/100 security rating with active CCTV, staff, and gated entry."
    }
  ],
  "confidence": "High (Validated R² 0.87, F1 0.95)"
}
```

---

### `GET /prediction/forecast`
Evaluates occupancy across time horizons (Now, +30m, +1h, +2h) to pinpoint optimal arrival window.

#### Query Parameters:
- `parking_name` (string, required): e.g. `"Central Mall Parking"`
- `hour` (int, optional, default: `14`): Base hour of day (0 to 23)

#### Response `200 OK`:
```json
{
  "parking_name": "Central Mall Parking",
  "current_time": "14:00",
  "forecast_points": [
    { "time_label": "Now", "target_hour": 14, "minute_offset": 0, "predicted_occupancy_rate": 0.38, "predicted_available_spaces": 136, "is_available": true, "demand_level": "LOW" },
    { "time_label": "+30 mins", "target_hour": 14, "minute_offset": 30, "predicted_occupancy_rate": 0.38, "predicted_available_spaces": 136, "is_available": true, "demand_level": "LOW" },
    { "time_label": "+1 hour", "target_hour": 15, "minute_offset": 60, "predicted_occupancy_rate": 0.42, "predicted_available_spaces": 128, "is_available": true, "demand_level": "MEDIUM" },
    { "time_label": "+2 hours", "target_hour": 16, "minute_offset": 120, "predicted_occupancy_rate": 0.51, "predicted_available_spaces": 108, "is_available": true, "demand_level": "MEDIUM" }
  ],
  "best_arrival_time": "Now",
  "recommendation_tip": "Best arrival time is Now (38% occupancy). Provides approximately 28 more available bays compared to arriving later."
}
```

---

## 5. Analytics & Administrative Registry

### `GET /analytics/overview`
Aggregated dataset metrics across the official dataset (17,305 raw hourly observations, 17,280 clean deduplicated records for ML training after removing 25 duplicate rows).

#### Response `200 OK`:
```json
{
  "total_monitored_lots": 8,
  "total_capacity": 1210,
  "average_occupancy_rate": 0.4538,
  "overall_available_spaces": 661,
  "occupancy_by_type": {
    "campus": 0.3821,
    "hospital": 0.5412,
    "mall": 0.6205,
    "market": 0.4910,
    "metro": 0.5824,
    "office": 0.5312,
    "open": 0.3204,
    "station": 0.5180
  },
  "hourly_trend": [ ... ],
  "security_risk_breakdown": { "Low": 8451, "High": 4515, "Medium": 4314 },
  "demand_distribution": { "LOW": 7775, "MEDIUM": 7008, "HIGH": 2497 },
  "dataset_version": "1.0.0 (Approved Baseline)",
  "last_updated": "2026-09-28 23:00:00"
}
```

### `GET /analytics/lots`
Returns metadata and operational parameters for all 8 monitored facilities in Delhi NCR.
