"""
Recommendation & Smart Parking Scoring Engine
Calculates multi-criteria Smart Parking Scores and ranks parking options
with full transparency, explainability, and vehicle suitability.
"""

from datetime import datetime
from typing import List, Dict, Any, Optional
from app.models.schemas import (
    ParkingPlace, VehicleType, SortBy, RecommendationRequest,
    RecommendationResponse, DataState
)
from app.services.discovery_service import discovery_service
from app.services.ml_service import ml_service
from app.models.schemas import PredictionRequest

class RecommendationService:
    @staticmethod
    def get_recommendations(req: RecommendationRequest) -> RecommendationResponse:
        # 1. Discover places nearby using discovery_service
        places, provider, attribution, note = discovery_service.discover_nearby_parking(
            lat=req.user_latitude,
            lon=req.user_longitude,
            radius_meters=req.radius_meters or 3000,
            vehicle_type=req.vehicle_type
        )

        # Determine target hour (taking into account arrival offset if specified)
        current_hour = datetime.now().hour
        if req.arrival_time_offset_minutes:
            current_hour = (current_hour + req.arrival_time_offset_minutes // 60) % 24

        # Night-Time Safety Bias: During evening and night hours (19:00 - 06:00),
        # driver safety is elevated: boost security weight by 1.35x to favor well-lit, CCTV-monitored facilities.
        is_night = (current_hour >= 19 or current_hour < 6)
        night_sec_boost = 1.35 if is_night else 1.0

        weights = {
            "availability": 0.35,
            "security": 0.20 * (req.security_priority or 1.0) * night_sec_boost,
            "price": 0.15 * (req.price_sensitivity or 1.0),
            "distance": 0.20,
            "vehicle_suitability": 0.10
        }
        # Normalize weights so they sum to 1.0
        total_w = sum(weights.values())
        norm_weights = {k: v / total_w for k, v in weights.items()}

        max_radius = float(req.radius_meters or 3000)

        # 2. Enrich with ML predictions if lot is monitored
        for p in places:
            # Distance sub-score (100 = 0m, 0 = max_radius)
            dist_clamped = min(p.distance_meters, max_radius)
            s_dist = max(0.0, 100.0 * (1.0 - (dist_clamped / max_radius)))

            # Vehicle sub-score
            s_veh = p.suitability_score

            # Security sub-score
            s_sec = p.security_score if p.security_score is not None else 60.0

            # Price sub-score (0 = expensive, 100 = free/cheapest)
            if p.price_per_hour is not None:
                # Assuming typical scale 0 to 60 Rs/hr
                s_price = max(0.0, 100.0 * (1.0 - (min(p.price_per_hour, 60.0) / 60.0)))
            elif p.fee == "no":
                s_price = 100.0
            else:
                s_price = 60.0  # neutral unknown

            # Availability sub-score and ML occupancy estimation for all facilities
            if ml_service.is_loaded:
                try:
                    pred_req = PredictionRequest(
                        parking_name=p.name,
                        parking_type=p.parking_type,
                        latitude=p.latitude,
                        longitude=p.longitude,
                        total_spaces=p.total_spaces or 120,
                        price_per_hour=p.price_per_hour or 30.0,
                        hour=current_hour,
                        security_score=p.security_score or 75.0
                    )
                    pred = ml_service.predict(pred_req)
                    p.occupancy_rate = pred.predicted_occupancy_rate
                    p.available_spaces = pred.predicted_available_spaces
                    p.data_state = DataState.ML_PREDICTION
                    s_avail = pred.availability_probability * 100.0
                except Exception:
                    s_avail = 60.0
            else:
                s_avail = 55.0  # fallback when ML service is offline

            # Calculate composite Smart Parking Score
            composite_score = (
                norm_weights["availability"] * s_avail +
                norm_weights["security"] * s_sec +
                norm_weights["price"] * s_price +
                norm_weights["distance"] * s_dist +
                norm_weights["vehicle_suitability"] * s_veh
            )
            p.smart_score = round(composite_score, 1)

        # 3. Sort according to user preference
        if req.sort_by == SortBy.DISTANCE:
            places.sort(key=lambda x: x.distance_meters)
        elif req.sort_by == SortBy.AVAILABILITY:
            places.sort(
                key=lambda x: (x.available_spaces if x.available_spaces is not None else -1),
                reverse=True
            )
        elif req.sort_by == SortBy.PRICE:
            places.sort(
                key=lambda x: (x.price_per_hour if x.price_per_hour is not None else 999.0)
            )
        else:  # Default SortBy.SMART_SCORE
            places.sort(
                key=lambda x: (x.smart_score if x.smart_score is not None else 0.0),
                reverse=True
            )

        top_choice = places[0] if places else None
        note_str = (
            f"Recommendations computed for {req.vehicle_type.value}. "
            f"Evaluated {len(places)} candidate facilities across {req.radius_meters}m search radius."
        )
        if is_night:
            note_str += f" Night-Time Safety Bias active ({current_hour:02d}:00): security criteria dynamically boosted to prioritize well-lit, CCTV-monitored facilities."

        return RecommendationResponse(
            total_candidates=len(places),
            vehicle_type=req.vehicle_type,
            top_recommendation=top_choice,
            ranked_places=places,
            scoring_weights={k: round(v, 3) for k, v in norm_weights.items()},
            note=note_str
        )

recommendation_service = RecommendationService()
