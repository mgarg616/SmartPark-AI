"""
Geospatial Discovery & Geocoding Endpoints
"""

from typing import Optional
from fastapi import APIRouter, Query, HTTPException
from app.models.schemas import (
    DiscoveryResponse, GeocodeResponse, GeocodeResult,
    VehicleType, ParkingPlace
)
from app.services.discovery_service import discovery_service
from app.core.config import settings

router = APIRouter()

@router.get("/nearby", response_model=DiscoveryResponse)
def get_nearby_parking(
    latitude: float = Query(..., ge=-90.0, le=90.0, description="Latitude of search center"),
    longitude: float = Query(..., ge=-180.0, le=180.0, description="Longitude of search center"),
    radius: int = Query(default=3000, ge=500, le=15000, description="Search radius in meters"),
    vehicle_type: VehicleType = Query(default=VehicleType.FOUR_XL, description="Selected vehicle category")
):
    try:
        places, provider, attribution, note = discovery_service.discover_nearby_parking(
            lat=latitude,
            lon=longitude,
            radius_meters=radius,
            vehicle_type=vehicle_type
        )

        state_summary = {}
        for p in places:
            s_val = p.data_state.value
            state_summary[s_val] = state_summary.get(s_val, 0) + 1

        return DiscoveryResponse(
            success=True,
            total_found=len(places),
            search_center={"latitude": latitude, "longitude": longitude},
            search_radius_meters=radius,
            vehicle_type=vehicle_type,
            data_state_summary=state_summary,
            results=places,
            provider=provider,
            attribution=attribution,
            note=note
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Discovery failed: {str(e)}")

@router.get("/geocode", response_model=GeocodeResponse)
def geocode_location(
    query: str = Query(..., min_length=2, description="Place, address, or landmark query")
):
    try:
        results_raw = discovery_service.geocode_place(query)
        results = [GeocodeResult(**item) for item in results_raw]
        return GeocodeResponse(
            success=True,
            query=query,
            results=results
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Geocoding failed: {str(e)}")
