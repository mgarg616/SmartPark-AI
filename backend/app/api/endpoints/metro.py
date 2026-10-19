"""
Verified Metro Transit Proximity Endpoint
"""

from typing import Optional
from fastapi import APIRouter, Query, HTTPException
from app.models.schemas import MetroInfo
from app.services.metro_service import metro_service

router = APIRouter()

@router.get("/nearest", response_model=MetroInfo)
def get_nearest_metro(
    latitude: float = Query(..., ge=-90.0, le=90.0, description="Latitude of parking location"),
    longitude: float = Query(..., ge=-180.0, le=180.0, description="Longitude of parking location"),
    max_radius_meters: Optional[int] = Query(default=1200, ge=100, le=10000, description="Max walking radius threshold in meters")
):
    try:
        return metro_service.find_nearest_metro(
            latitude=latitude,
            longitude=longitude,
            max_radius_meters=max_radius_meters
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Metro calculation error: {str(e)}")
