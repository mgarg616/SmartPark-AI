"""
Configurable Realistic Pricing Service for SmartPark AI
Supports municipal & commercial tariffs in INR with duration slabs,
vehicle category multipliers, official source provenance, and transparent breakdowns.
"""

import os
import json
from typing import Dict, Any, Optional
from app.models.schemas import PriceBreakdown, VehicleType

CONFIG_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "data", "pricing_config.json")
)

class PricingService:
    def __init__(self, config_path: str = CONFIG_PATH):
        self.config_path = config_path
        self.config: Dict[str, Any] = {}
        self.load_config()

    def load_config(self):
        if os.path.exists(self.config_path):
            try:
                with open(self.config_path, "r", encoding="utf-8") as f:
                    self.config = json.load(f)
            except Exception as e:
                print(f"Warning: Failed to load pricing config from {self.config_path}: {e}")
                self.config = {}
        else:
            print(f"Warning: Pricing config not found at {self.config_path}. Using hardcoded fallback.")
            self.config = {}

    def get_pricing_breakdown(
        self,
        parking_id: Optional[str] = None,
        parking_name: Optional[str] = None,
        parking_type: str = "surface",
        vehicle_type: VehicleType = VehicleType.FOUR_XL,
        duration_hours: float = 2.0
    ) -> PriceBreakdown:
        tariffs = self.config.get("tariffs", {})
        default_estimates = self.config.get("default_zone_estimates", {})

        # 1. Match verified tariff by lot ID or facility name
        matched_tariff = None
        if parking_id and parking_id in tariffs:
            matched_tariff = tariffs[parking_id]
        elif parking_name:
            for tid, tdata in tariffs.items():
                if tdata.get("facility_name", "").lower() == parking_name.lower():
                    matched_tariff = tdata
                    break

        vehicle_val = vehicle_type.value if hasattr(vehicle_type, "value") else str(vehicle_type)

        if matched_tariff:
            rates = matched_tariff.get("rates", {})
            hourly_base = float(rates.get("hourly_base", 30.0))
            multipliers = matched_tariff.get("vehicle_multipliers", {})
            multiplier = float(multipliers.get(vehicle_val, 1.0))
            effective_hourly = round(hourly_base * multiplier, 2)

            # Slab or hourly duration calculation
            if duration_hours <= 1.0:
                est_total = effective_hourly
            elif duration_hours <= 2.0 and "first_two_hours" in rates:
                est_total = float(rates["first_two_hours"]) * multiplier
            elif duration_hours <= 6.0 and "up_to_6_hrs" in rates:
                est_total = float(rates["up_to_6_hrs"]) * multiplier
            else:
                first_part = float(rates.get("first_two_hours", hourly_base * 2))
                subsequent = float(rates.get("subsequent_hour", hourly_base))
                remaining_hrs = max(0.0, duration_hours - 2.0)
                calc_total = (first_part + remaining_hrs * subsequent) * multiplier
                day_cap = float(rates.get("day_max", 300.0)) * multiplier
                est_total = min(calc_total, day_cap)

            return PriceBreakdown(
                currency="INR",
                currency_symbol="₹",
                hourly_rate=effective_hourly,
                estimated_total=round(est_total, 2),
                duration_hours=round(duration_hours, 1),
                rate_period=matched_tariff.get("rate_period", "Hourly Rate"),
                is_verified_rate=True,
                rate_source=matched_tariff.get("source_name", "Published Operator Tariff"),
                source_url=matched_tariff.get("source_url"),
                last_verified=matched_tariff.get("last_verified", "2026-09-01"),
                disclaimer=matched_tariff.get("disclaimer", "Published tariff from verified facility operator."),
                vehicle_type_applied=vehicle_val
            )

        # 2. Fallback to locality / type estimate with explicit demo/estimate labels
        ptype_clean = parking_type.lower() if parking_type else "default"
        estimate_data = default_estimates.get(ptype_clean, default_estimates.get("default", {}))

        base_rate = float(estimate_data.get("hourly_base", 20.0))
        # Generic vehicle multiplier
        if "scooter" in vehicle_val.lower() or "bike" in vehicle_val.lower() or "motorcycle" in vehicle_val.lower():
            v_mult = 0.5
        elif "7-seater" in vehicle_val.lower():
            v_mult = 1.15
        else:
            v_mult = 1.0

        effective_rate = round(base_rate * v_mult, 2)
        est_total = round(effective_rate * duration_hours, 2)
        day_cap = float(estimate_data.get("day_max", 120.0)) * v_mult
        est_total = min(est_total, day_cap)

        return PriceBreakdown(
            currency="INR",
            currency_symbol="₹",
            hourly_rate=effective_rate,
            estimated_total=round(est_total, 2),
            duration_hours=round(duration_hours, 1),
            rate_period=estimate_data.get("rate_period", "Estimated Hourly"),
            is_verified_rate=False,
            rate_source=estimate_data.get("source_name", "Municipal Baseline Benchmark"),
            source_url=estimate_data.get("source_url", "https://mcdonline.nic.in/"),
            last_verified="2026-10-01",
            disclaimer=estimate_data.get(
                "disclaimer",
                "Illustrative demo estimate based on municipal zone benchmarks. Not an official live meter."
            ),
            vehicle_type_applied=vehicle_val
        )

pricing_service = PricingService()
