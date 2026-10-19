"""
Health Check and System Diagnostics Endpoint
"""

import os
from fastapi import APIRouter
from app.models.schemas import HealthCheckResponse
from app.core.config import settings
from app.services.ml_service import ml_service

router = APIRouter()

@router.get("/health", response_model=HealthCheckResponse)
def health_check():
    dataset_exists = os.path.exists(settings.DATASET_PATH)
    active = ["GeospatialDiscovery", "VehicleSuitability", "RecommendationEngine"]
    if ml_service.is_loaded:
        active.append("MLInferencePipeline")
    
    return HealthCheckResponse(
        status="healthy",
        version=settings.VERSION,
        models_loaded=ml_service.is_loaded,
        dataset_present=dataset_exists,
        active_services=active
    )
