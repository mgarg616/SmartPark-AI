"""
Unit Tests for SmartPark AI Machine Learning Pipeline
"""

import os
import pytest
import numpy as np
import pandas as pd
from app.services.ml_service import ml_service
from app.models.schemas import PredictionRequest, DemandLevel, SecurityRisk, DataState

def test_models_loaded():
    assert ml_service.is_loaded is True
    assert ml_service.availability_model is not None
    assert ml_service.occupancy_model is not None
    assert ml_service.security_model is not None
    assert ml_service.duration_model is not None

def test_prediction_output_schema():
    req = PredictionRequest(
        parking_name="Central Mall Parking",
        parking_type="mall",
        latitude=28.6315,
        longitude=77.2167,
        total_spaces=220,
        price_per_hour=40.0,
        hour=15,
        day_of_week=3,
        temperature=32.0,
        weather_condition="Clear"
    )
    res = ml_service.predict(req)
    
    assert res.parking_name == "Central Mall Parking"
    assert isinstance(res.is_available, bool)
    assert 0.0 <= res.availability_probability <= 1.0
    assert 0.0 <= res.predicted_occupancy_rate <= 1.0
    assert 0 <= res.predicted_occupied_spaces <= res.total_spaces
    assert res.predicted_available_spaces == res.total_spaces - res.predicted_occupied_spaces
    assert res.demand_level in [DemandLevel.LOW, DemandLevel.MEDIUM, DemandLevel.HIGH]
    assert res.security_risk in [SecurityRisk.LOW, SecurityRisk.MEDIUM, SecurityRisk.HIGH]
    assert res.data_state == DataState.ML_PREDICTION
    assert len(res.explanation) > 0

def test_forecast_what_if():
    res = ml_service.forecast_what_if("City Center Parking", base_hour=14)
    assert res.parking_name == "City Center Parking"
    assert len(res.forecast_points) == 4
    assert res.best_arrival_time in ["Now", "+30 mins", "+1 hour", "+2 hours"]
    assert len(res.recommendation_tip) > 10
