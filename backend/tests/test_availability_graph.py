"""
API endpoint tests for Parking Availability Graph and Metro Endpoints
"""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_availability_graph_endpoint():
    response = client.get(
        "/api/analytics/availability-graph",
        params={
            "latitude": 28.6139,
            "longitude": 77.2090,
            "radius": 3000,
            "hour": 15,
            "vehicle_type": "4XL car"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "facilities" in data
    assert "diurnal_curve" in data
    assert "summary" in data
    assert len(data["diurnal_curve"]) == 24
    assert data["selected_hour"] == 15
    assert data["summary"]["total_capacity"] > 0
    assert len(data["facilities"]) > 0

    first_fac = data["facilities"][0]
    assert "total_spaces" in first_fac
    assert "occupied_spaces" in first_fac
    assert "available_spaces" in first_fac
    assert "occupancy_rate" in first_fac
    assert "hourly_rate" in first_fac

def test_metro_nearest_endpoint():
    response = client.get(
        "/api/metro/nearest",
        params={
            "latitude": 28.6328,
            "longitude": 77.2195,
            "max_radius_meters": 1000
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_coverage_available"] is True
    assert data["has_metro_nearby"] is True
    assert "Rajiv Chowk" in data["station_name"]
