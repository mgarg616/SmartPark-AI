"""
Unit tests for Verified Metro Transit Service
"""

import pytest
from app.services.metro_service import metro_service

def test_metro_near_connaught_place():
    # Lat: 28.6315, Lon: 77.2167 (Connaught Place) is ~300m from Rajiv Chowk Metro
    metro = metro_service.find_nearest_metro(28.6315, 77.2167, max_radius_meters=1200)
    assert metro.is_coverage_available is True
    assert metro.has_metro_nearby is True
    assert "Rajiv Chowk" in (metro.station_name or "")
    assert metro.distance_meters is not None
    assert metro.distance_meters < 800
    assert metro.walking_time_minutes is not None
    assert metro.walking_time_minutes <= 10
    assert "Verified Metro Station" in metro.status_message

def test_metro_far_from_station_in_covered_city():
    # Location far from any metro station but still in Delhi NCR (e.g. edge of outer Delhi)
    metro = metro_service.find_nearest_metro(28.7500, 77.0100, max_radius_meters=1000)
    assert metro.is_coverage_available is True
    # Either outside walking radius or station distance > 1000m
    if not metro.has_metro_nearby:
        assert "not available nearby" in metro.status_message.lower()

def test_metro_near_pari_chowk_greater_noida():
    # Lat: 28.4688, Lon: 77.5143 (Pari Chowk, Greater Noida)
    metro = metro_service.find_nearest_metro(28.4688, 77.5143, max_radius_meters=1200)
    assert metro.is_coverage_available is True
    assert metro.has_metro_nearby is True
    assert "Pari Chowk" in (metro.station_name or "")
    assert metro.distance_meters is not None
    assert metro.distance_meters < 600
    assert any("Aqua Line" in line for line in (metro.lines or []))

def test_metro_unsupported_region():
    # Varanasi / BHU coordinates: 25.2677, 82.9913 (no metro system)
    metro = metro_service.find_nearest_metro(25.2677, 82.9913, max_radius_meters=1200)
    assert metro.has_metro_nearby is False
    assert metro.is_coverage_available is False
    assert "Metro data unavailable for this region" in metro.status_message
