"""
Integration Tests for FastAPI Backend Endpoints
"""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_root_endpoint():
    res = client.get("/")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "online"
    assert data["project"] == "SmartPark AI"

def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "healthy"
    assert data["models_loaded"] is True
    assert data["dataset_present"] is True

def test_prediction_endpoint_valid():
    payload = {
        "parking_name": "Metro Station Parking",
        "parking_type": "metro",
        "latitude": 28.6129,
        "longitude": 77.2295,
        "total_spaces": 140,
        "price_per_hour": 20.0,
        "hour": 9,
        "day_of_week": 1,
        "temperature": 29.0
    }
    res = client.post("/api/prediction/predict", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["parking_name"] == "Metro Station Parking"
    assert 0 <= data["predicted_occupied_spaces"] <= 140

def test_forecast_endpoint():
    res = client.get("/api/prediction/forecast?parking_name=Central Mall Parking&hour=16")
    assert res.status_code == 200
    data = res.json()
    assert "forecast_points" in data
    assert len(data["forecast_points"]) == 4

def test_discovery_nearby():
    res = client.get("/api/discovery/nearby?latitude=28.6315&longitude=77.2167&radius=3000&vehicle_type=4XL%20car")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["total_found"] > 0
    assert len(data["results"]) > 0

def test_recommendations_endpoint():
    payload = {
        "user_latitude": 28.6315,
        "user_longitude": 77.2167,
        "radius_meters": 3000,
        "vehicle_type": "7-seater car",
        "sort_by": "smart_score"
    }
    res = client.post("/api/recommendations", json=payload)
    assert res.status_code == 200
    data = res.json()
    if data["total_candidates"] == 0:
        pytest.skip("Live OSM/Nominatim discovery returned no candidates (network unreachable or rate limited)")
    assert data["top_recommendation"] is not None

def test_recommendations_pari_chowk():
    payload = {
        "user_latitude": 28.4688,
        "user_longitude": 77.5143,
        "radius_meters": 3000,
        "vehicle_type": "4XL car",
        "sort_by": "distance"
    }
    res = client.post("/api/recommendations", json=payload)
    assert res.status_code == 200
    data = res.json()
    if data["total_candidates"] == 0:
        pytest.skip("Live OSM/Nominatim discovery returned no candidates (network unreachable or rate limited)")
    assert data["top_recommendation"] is not None
    top = data["top_recommendation"]
    # Verify that the nearest metro found is a local Greater Noida NMRC Aqua Line station (e.g., Pari Chowk, Alpha 1, Knowledge Park)
    assert top["metro_info"] is not None
    assert top["metro_info"]["network"] == "Noida Metro (NMRC)"
    assert any(st in top["metro_info"]["station_name"] for st in ["Pari Chowk", "Alpha 1", "Knowledge Park"])
    # Verify distance is within the 3000m radius
    assert top["distance_meters"] <= 3000


def test_analytics_overview_requires_admin():
    # Unauthenticated request must be rejected (backend RBAC)
    unauth = client.get("/api/analytics/overview")
    assert unauth.status_code == 403

    # Non-admin user token must be rejected
    from app.services.auth_service import create_access_token
    user_token = create_access_token("driver_user", "user")
    forbidden = client.get(
        "/api/analytics/overview",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert forbidden.status_code == 403

    # Admin token must succeed
    admin_token = create_access_token("admin_user", "admin")
    res = client.get(
        "/api/analytics/overview",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["total_monitored_lots"] == 8
    assert data["total_capacity"] > 1000
    assert len(data["hourly_trend"]) == 24
