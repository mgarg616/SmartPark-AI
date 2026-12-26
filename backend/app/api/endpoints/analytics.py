"""
Analytics & Historical Dataset Insights Endpoints
"""

import os
from datetime import datetime
from fastapi import APIRouter, HTTPException, Query, Depends
import pandas as pd
from app.core.config import settings
from app.models.schemas import (
    AnalyticsOverview, AvailabilityGraphResponse, FacilityGraphPoint,
    VehicleType, DataState, SecurityRisk, PredictionRequest
)
from app.services.discovery_service import discovery_service
from app.services.ml_service import ml_service
from app.api.endpoints.auth import require_admin

router = APIRouter()

_cached_overview = None
_cached_lots = None


def _get_dataset_path() -> str:
    if os.path.exists(settings.DATASET_PATH):
        return settings.DATASET_PATH
    for fname in ("smartpark_synthetic_dataset.csv", "smartpark_dataset.csv"):
        cand = os.path.join(settings.BASE_DIR, fname)
        if os.path.exists(cand):
            return cand
    raise HTTPException(status_code=404, detail="Dataset file not found.")


@router.get("/overview", response_model=AnalyticsOverview)
def get_analytics_overview(_admin=Depends(require_admin)):
    global _cached_overview
    if _cached_overview is not None:
        return _cached_overview

    dataset_path = _get_dataset_path()

    try:
        # Load dataset summary (cached/efficient reading)
        df = pd.read_csv(dataset_path, low_memory=False)
        
        # Calculate key metrics
        unique_lots = df["parking_name"].nunique()
        lot_caps = df.groupby("parking_name")["total_spaces"].first()
        total_capacity = int(lot_caps.sum())
        
        avg_occ = float(df["occupancy_rate"].mean())
        est_available = int(round((1.0 - avg_occ) * total_capacity))
        
        # Occupancy by parking type
        occ_by_type = (
            df.groupby("parking_type")["occupancy_rate"]
            .mean()
            .round(4)
            .to_dict()
        )

        # Hourly trend (24 hours)
        hourly_series = (
            df.groupby("hour")["occupancy_rate"]
            .mean()
            .round(4)
        )
        hourly_trend = [
            {"hour": int(h), "occupancy_rate": float(rate)}
            for h, rate in hourly_series.items()
        ]

        # Security risk breakdown
        sec_dist = df["security_risk"].value_counts().to_dict()

        # Demand distribution
        demand_dist = df["demand_level"].value_counts().to_dict()

        _cached_overview = AnalyticsOverview(
            total_monitored_lots=unique_lots,
            total_capacity=total_capacity,
            average_occupancy_rate=round(avg_occ, 4),
            overall_available_spaces=est_available,
            occupancy_by_type=occ_by_type,
            hourly_trend=hourly_trend,
            security_risk_breakdown=sec_dist,
            demand_distribution=demand_dist,
            dataset_version="1.0.0 (Approved Baseline)",
            last_updated="2026-09-28 23:00:00"
        )
        return _cached_overview
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analytics computation failed: {str(e)}")

@router.get("/lots")
def get_monitored_lots(_admin=Depends(require_admin)):
    global _cached_lots
    if _cached_lots is not None:
        return _cached_lots

    dataset_path = _get_dataset_path()

    try:
        df = pd.read_csv(dataset_path, low_memory=False)
        lots = df.groupby("parking_name").agg({
            "parking_id": "first",
            "parking_type": "first",
            "latitude": "first",
            "longitude": "first",
            "total_spaces": "first",
            "price_per_hour": "first",
            "security_score": "mean",
            "security_risk": "last",
            "occupancy_rate": "mean"
        }).reset_index()

        lots["occupancy_rate"] = lots["occupancy_rate"].round(3)
        lots["security_score"] = lots["security_score"].round(1)
        _cached_lots = lots.to_dict(orient="records")
        return _cached_lots
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lots retrieval failed: {str(e)}")

@router.get("/availability-graph", response_model=AvailabilityGraphResponse)
def get_availability_graph(
    latitude: float = Query(default=28.6139, ge=-90.0, le=90.0, description="Latitude of location"),
    longitude: float = Query(default=77.2090, ge=-180.0, le=180.0, description="Longitude of location"),
    radius: int = Query(default=3000, ge=500, le=15000, description="Radius in meters"),
    hour: int = Query(default=14, ge=0, le=23, description="Arrival hour (0-23)"),
    vehicle_type: VehicleType = Query(default=VehicleType.FOUR_XL, description="Vehicle category")
):
    try:
        places, provider, attribution, note = discovery_service.discover_nearby_parking(
            lat=latitude,
            lon=longitude,
            radius_meters=radius,
            vehicle_type=vehicle_type
        )

        facility_points = []
        total_capacity_sum = 0
        total_occupied_sum = 0
        total_available_sum = 0

        for p in places:
            cap = p.total_spaces or 120
            is_mon = p.verified or p.data_state == DataState.ML_PREDICTION

            # Model prediction at requested arrival hour for all discovered facilities
            if ml_service.is_loaded:
                pred_req = PredictionRequest(
                    parking_name=p.name,
                    parking_type=p.parking_type,
                    latitude=p.latitude,
                    longitude=p.longitude,
                    total_spaces=cap,
                    price_per_hour=p.price_per_hour or 30.0,
                    hour=hour,
                    security_score=p.security_score or 75.0
                )
                pred = ml_service.predict(pred_req)
                occ_rate = pred.predicted_occupancy_rate
                occ_spaces = pred.predicted_occupied_spaces
                avail_spaces = pred.predicted_available_spaces
                d_state = DataState.ML_PREDICTION
            else:
                # Baseline estimate when ML service is offline
                occ_rate = 0.50
                occ_spaces = int(round(cap * occ_rate))
                avail_spaces = cap - occ_spaces
                d_state = DataState.UNKNOWN

            metro_name = p.metro_info.station_name if p.metro_info and p.metro_info.has_metro_nearby else None
            h_rate = p.price_breakdown.hourly_rate if p.price_breakdown else (p.price_per_hour or 20.0)

            total_capacity_sum += cap
            total_occupied_sum += occ_spaces
            total_available_sum += avail_spaces

            facility_points.append(FacilityGraphPoint(
                id=p.id,
                parking_name=p.name,
                parking_type=p.parking_type,
                total_spaces=cap,
                occupied_spaces=occ_spaces,
                available_spaces=avail_spaces,
                occupancy_rate=round(occ_rate, 4),
                data_state=d_state,
                is_monitored=is_mon,
                hourly_rate=h_rate,
                security_risk=p.security_risk,
                metro_station_nearby=metro_name
            ))

        # Build 24-hour diurnal profile curve for area / top facility
        diurnal_curve = []
        target_lot_name = facility_points[0].parking_name if facility_points else "Central Mall Parking"
        lot_type = facility_points[0].parking_type if facility_points else "mall"

        if ml_service.is_loaded:
            for h in range(24):
                pred_req = PredictionRequest(
                    parking_name=target_lot_name,
                    parking_type=lot_type,
                    latitude=latitude,
                    longitude=longitude,
                    total_spaces=200,
                    hour=h
                )
                pred = ml_service.predict(pred_req)
                diurnal_curve.append({
                    "hour": h,
                    "occupancy_rate": pred.predicted_occupancy_rate,
                    "available_spaces": pred.predicted_available_spaces,
                    "is_peak": h in [8, 9, 10, 17, 18, 19, 20]
                })
        else:
            diurnal_curve = [{"hour": h, "occupancy_rate": 0.5, "available_spaces": 100, "is_peak": False} for h in range(24)]

        avg_occ = round(total_occupied_sum / max(1, total_capacity_sum), 4)

        return AvailabilityGraphResponse(
            timestamp=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            search_center={"latitude": latitude, "longitude": longitude},
            selected_hour=hour,
            facilities=facility_points,
            diurnal_curve=diurnal_curve,
            summary={
                "total_facilities": len(facility_points),
                "monitored_count": sum(1 for f in facility_points if f.is_monitored),
                "total_capacity": total_capacity_sum,
                "total_occupied": total_occupied_sum,
                "total_available": total_available_sum,
                "average_occupancy_rate": avg_occ
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Graph generation error: {str(e)}")

