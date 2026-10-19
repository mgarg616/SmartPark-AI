"""
Unit tests for Realistic Configurable Pricing Service
"""

import pytest
from app.services.pricing_service import pricing_service
from app.models.schemas import VehicleType

def test_pricing_verified_lot():
    # Central Mall Parking (lot_1) verified tariff
    breakdown = pricing_service.get_pricing_breakdown(
        parking_id="lot_1",
        parking_name="Central Mall Parking",
        parking_type="mall",
        vehicle_type=VehicleType.FOUR_XL,
        duration_hours=2.0
    )
    assert breakdown.currency == "INR"
    assert breakdown.currency_symbol == "₹"
    assert breakdown.is_verified_rate is True
    assert breakdown.hourly_rate == 40.0
    assert breakdown.estimated_total == 70.0  # first_two_hours slab
    assert "ndmc" in (breakdown.source_url or "").lower() or "mall" in breakdown.rate_source.lower()

def test_pricing_vehicle_multiplier():
    # Scooter rate should be lower than 4XL car
    car_breakdown = pricing_service.get_pricing_breakdown(
        parking_id="lot_1",
        parking_name="Central Mall Parking",
        vehicle_type=VehicleType.FOUR_XL,
        duration_hours=1.0
    )
    scooter_breakdown = pricing_service.get_pricing_breakdown(
        parking_id="lot_1",
        parking_name="Central Mall Parking",
        vehicle_type=VehicleType.SCOOTER,
        duration_hours=1.0
    )
    assert scooter_breakdown.hourly_rate < car_breakdown.hourly_rate
    assert scooter_breakdown.estimated_total < car_breakdown.estimated_total

def test_pricing_unverified_lot_estimate():
    # Generic unmonitored lot should return estimated benchmark with disclaimer
    breakdown = pricing_service.get_pricing_breakdown(
        parking_id=None,
        parking_name="Random Public Lot #9999",
        parking_type="surface",
        vehicle_type=VehicleType.FOUR_XL,
        duration_hours=3.0
    )
    assert breakdown.is_verified_rate is False
    assert "estimate" in breakdown.disclaimer.lower() or "benchmark" in breakdown.disclaimer.lower()
    assert breakdown.estimated_total > 0
