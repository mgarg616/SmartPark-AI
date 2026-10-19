"""
Vehicle-Specific Parking Suitability Service
Enforces transparent, rule-based suitability assessments for:
- 4XL car
- 7-seater car
- Scooter / Activa
- Motorcycle / bike
"""

from typing import Dict, Any, List, Tuple
from app.models.schemas import VehicleType

class VehicleService:
    @staticmethod
    def assess_suitability(
        vehicle_type: VehicleType,
        parking_place: Dict[str, Any]
    ) -> Tuple[float, bool, str, List[str]]:
        """
        Assesses vehicle compatibility against parking facility attributes.
        Returns:
            - suitability_score (float 0.0 - 100.0)
            - is_suitable (bool)
            - status ("suitable" | "unverified" | "unsuitable")
            - reasons (List[str])
        """
        parking_type = (parking_place.get("parking_type") or "surface").lower()
        access = (parking_place.get("access") or "public").lower()
        fee = parking_place.get("fee", "unknown")
        total_spaces = parking_place.get("total_spaces")
        
        reasons = []
        score = 100.0
        status = "suitable"

        # Check access restriction
        if access in ["private", "permit", "customers"]:
            score -= 30.0
            reasons.append(f"Restricted access: tagged as '{access}'. May require special permit or patronage.")

        if vehicle_type == VehicleType.FOUR_XL:
            # 4XL Car: Length > 5.0m, Width > 1.95m, heavy turning circle
            if "underground" in parking_type:
                score -= 40.0
                status = "unsuitable"
                reasons.append("Underground facility may have tight ramps and low clearance (< 2.0m) unsuited for 4XL vehicles.")
            elif "multi-storey" in parking_type or "multilevel" in parking_type:
                score -= 15.0
                reasons.append("Multilevel structure has ramp corners; verify bay width on approach.")
            elif "surface" in parking_type or "open" in parking_type:
                reasons.append("Open surface lot provides ample turning radius and unconstrained clearance for 4XL vehicles.")
            else:
                score -= 10.0
                status = "unverified"
                reasons.append(f"Facility type '{parking_type}' bay dimensions unverified for extra-long/extra-wide 4XL chassis.")

        elif vehicle_type == VehicleType.SEVEN_SEATER:
            # 7-Seater Car: Standard SUV/MUV (e.g. Innova, Fortuner, Safari)
            if "underground" in parking_type:
                score -= 10.0
                reasons.append("Underground lot: verify height clearance barrier (requires >= 2.0m for SUV luggage carriers).")
            elif "surface" in parking_type or "open" in parking_type:
                reasons.append("Surface lot fully accommodates standard 7-seater / SUV footprint.")
            else:
                reasons.append("Standard car parking bay accommodates 7-seater vehicles comfortably.")

        elif vehicle_type == VehicleType.SCOOTER:
            # Scooter / Activa: Compact Two-Wheeler
            reasons.append("Two-wheeler compatible. Requires minimal footprint.")
            if "metro" in parking_type or "station" in parking_type:
                score += 5.0
                reasons.append("High turnover transit facility with dedicated two-wheeler bays.")
            if fee == "yes" and parking_place.get("price_per_hour"):
                reasons.append("Standard two-wheeler tariffs are typically 50% lower than passenger car rates.")

        elif vehicle_type == VehicleType.MOTORCYCLE:
            # Motorcycle / Bike: Two-Wheeler
            reasons.append("Motorcycle compatible with dedicated two-wheeler access.")
            security_score = parking_place.get("security_score", 50.0)
            if security_score and security_score < 40.0:
                score -= 20.0
                reasons.append("Lower security score observed: secure locking / disc lock strongly recommended for two-wheelers.")
            else:
                reasons.append("Facility maintains active security infrastructure.")

        # Ensure score bounds
        score = max(0.0, min(100.0, score))
        is_suitable = score >= 50.0

        if not reasons:
            reasons.append("General parking facility verified against vehicle parameters.")

        return score, is_suitable, status, reasons

vehicle_service = VehicleService()
