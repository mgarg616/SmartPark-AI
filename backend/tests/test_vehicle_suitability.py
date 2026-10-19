"""
Unit Tests for Vehicle Suitability Engine
"""

import pytest
from app.models.schemas import VehicleType
from app.services.vehicle_service import vehicle_service

def test_four_xl_suitability():
    # 4XL in surface lot
    surface_lot = {"parking_type": "surface", "access": "public", "fee": "yes"}
    score, is_suitable, status, reasons = vehicle_service.assess_suitability(
        VehicleType.FOUR_XL, surface_lot
    )
    assert is_suitable is True
    assert score >= 80.0
    assert any("Open surface lot" in r for r in reasons)

    # 4XL in underground lot (should be flagged as unsuitable or penalized)
    underground_lot = {"parking_type": "underground", "access": "public"}
    score_u, is_suitable_u, status_u, reasons_u = vehicle_service.assess_suitability(
        VehicleType.FOUR_XL, underground_lot
    )
    assert score_u < score
    assert status_u == "unsuitable"

def test_scooter_and_motorcycle():
    lot = {"parking_type": "metro", "access": "public", "fee": "yes", "price_per_hour": 20.0}
    score_scooter, _, _, reasons_scooter = vehicle_service.assess_suitability(
        VehicleType.SCOOTER, lot
    )
    assert score_scooter >= 90.0
    assert any("dedicated two-wheeler" in r.lower() for r in reasons_scooter)

def test_seven_seater_clearance():
    lot = {"parking_type": "surface", "access": "public"}
    score, is_suitable, _, reasons = vehicle_service.assess_suitability(
        VehicleType.SEVEN_SEATER, lot
    )
    assert is_suitable is True
    assert score == 100.0
