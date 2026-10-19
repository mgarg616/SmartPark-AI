"""
Machine Learning Prediction and What-If Forecast Endpoints
"""

from typing import Dict, Any
from fastapi import APIRouter, HTTPException, Query
from app.models.schemas import (
    PredictionRequest, PredictionResponse, ForecastResponse
)
from app.services.ml_service import ml_service

router = APIRouter()

@router.post("/predict", response_model=PredictionResponse)
def predict_parking(req: PredictionRequest):
    if not ml_service.is_loaded:
        raise HTTPException(
            status_code=503,
            detail="Machine learning models are not yet loaded. Please ensure training artifacts exist."
        )
    try:
        response = ml_service.predict(req)
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Inference error: {str(e)}")

@router.get("/forecast", response_model=ForecastResponse)
def get_forecast(
    parking_name: str = Query(default="Central Mall Parking", description="Monitored facility name"),
    hour: int = Query(default=14, ge=0, le=23, description="Base hour of day")
):
    if not ml_service.is_loaded:
        raise HTTPException(
            status_code=503,
            detail="Machine learning models are not loaded."
        )
    try:
        response = ml_service.forecast_what_if(parking_name=parking_name, base_hour=hour)
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Forecast error: {str(e)}")

@router.get("/models")
def get_model_metadata():
    if not ml_service.is_loaded:
        return {
            "status": "not_loaded",
            "message": "Models not loaded."
        }
    return {
        "status": "ready",
        "metrics": ml_service.metrics,
        "monitored_lots": list(ml_service.known_lots.keys())
    }
