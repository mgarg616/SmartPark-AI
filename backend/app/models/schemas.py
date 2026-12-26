"""
Pydantic Schemas and Data Models for SmartPark AI
"""

from typing import Optional, List, Dict, Any
from enum import Enum
from pydantic import BaseModel, Field

class VehicleType(str, Enum):
    FOUR_XL = "4XL car"
    SEVEN_SEATER = "7-seater car"
    SCOOTER = "Scooter / Activa"
    MOTORCYCLE = "Motorcycle / bike"

class DataState(str, Enum):
    LIVE_VERIFIED = "live_verified"
    ML_PREDICTION = "ml_prediction"
    HISTORICAL = "historical"
    UNKNOWN = "unknown"
    DEMO = "demo"

class SortBy(str, Enum):
    DISTANCE = "distance"
    SMART_SCORE = "smart_score"
    AVAILABILITY = "availability"
    PRICE = "price"

class DemandLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"

class SecurityRisk(str, Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"

# --- Pricing & Metro Schemas ---

class PriceBreakdown(BaseModel):
    currency: str = "INR"
    currency_symbol: str = "₹"
    hourly_rate: float
    estimated_total: float
    duration_hours: float = 2.0
    rate_period: str
    is_verified_rate: bool
    rate_source: str
    source_url: Optional[str] = None
    last_verified: Optional[str] = None
    disclaimer: str
    vehicle_type_applied: str

class MetroInfo(BaseModel):
    has_metro_nearby: bool
    station_name: Optional[str] = None
    network: Optional[str] = None
    lines: List[str] = []
    distance_meters: Optional[float] = None
    walking_time_minutes: Optional[int] = None
    is_coverage_available: bool = True
    status_message: str
    source_url: Optional[str] = None

# --- Discovery & Geospatial Schemas ---

class ParkingPlace(BaseModel):
    id: str
    name: str
    latitude: float
    longitude: float
    distance_meters: float
    drive_time_minutes: Optional[int] = None
    parking_type: str = "surface"
    total_spaces: Optional[int] = None
    available_spaces: Optional[int] = None
    occupancy_rate: Optional[float] = None
    price_per_hour: Optional[float] = None
    price_breakdown: Optional[PriceBreakdown] = None
    metro_info: Optional[MetroInfo] = None
    fee: Optional[str] = "unknown"
    access: Optional[str] = "public"
    data_state: DataState = DataState.UNKNOWN
    source: str = "OpenStreetMap"
    osm_url: Optional[str] = None
    verified: bool = False
    suitability_score: float = 100.0
    suitability_reasons: List[str] = []
    smart_score: Optional[float] = None
    security_score: Optional[float] = None
    security_risk: Optional[SecurityRisk] = None
    security_disclaimer: Optional[str] = "Model estimate based on physical security infrastructure. Not a guarantee or police crime statistic."
    is_favourite: bool = False

class DiscoveryResponse(BaseModel):
    success: bool
    total_found: int
    search_center: Dict[str, float]
    search_radius_meters: int
    vehicle_type: VehicleType
    data_state_summary: Dict[str, int]
    results: List[ParkingPlace]
    provider: str
    attribution: str
    note: Optional[str] = None

class GeocodeResult(BaseModel):
    display_name: str
    latitude: float
    longitude: float
    type: Optional[str] = None
    importance: Optional[float] = None
    is_broader_match: bool = False

class GeocodeResponse(BaseModel):
    success: bool
    query: str
    results: List[GeocodeResult]
    is_ambiguous: bool = False   # True when >1 result with genuinely different locations
    diagnostic: Optional[str] = None  # human-readable note shown to user

# --- ML Prediction & Forecast Schemas ---

class PredictionRequest(BaseModel):
    parking_name: Optional[str] = "Central Mall Parking"
    parking_type: Optional[str] = "mall"
    latitude: Optional[float] = 28.6315
    longitude: Optional[float] = 77.2167
    total_spaces: Optional[int] = 220
    price_per_hour: Optional[float] = 40.0
    hour: Optional[int] = Field(default=14, ge=0, le=23)
    day_of_week: Optional[int] = Field(default=2, ge=0, le=6)
    is_weekend: Optional[int] = Field(default=0, ge=0, le=1)
    is_holiday: Optional[int] = Field(default=0, ge=0, le=1)
    event_nearby: Optional[int] = Field(default=0, ge=0, le=1)
    event_type: Optional[str] = "No Event"
    event_size: Optional[int] = 0
    temperature: Optional[float] = 30.0
    rainfall: Optional[float] = 0.0
    weather_condition: Optional[str] = "Clear"
    traffic_level: Optional[float] = 35.0
    cctv_coverage: Optional[int] = 90
    lighting_score: Optional[int] = 85
    security_staff: Optional[int] = 1
    entry_monitoring: Optional[int] = 1
    exit_monitoring: Optional[int] = 1
    historical_incident_rate: Optional[float] = 0.6
    parking_isolated: Optional[int] = 0
    security_score: Optional[float] = 82.0

class PredictionResponse(BaseModel):
    parking_name: str
    timestamp_evaluated: str
    is_available: bool
    availability_probability: float
    predicted_occupancy_rate: float
    predicted_occupied_spaces: int
    predicted_available_spaces: int
    total_spaces: int
    demand_level: DemandLevel
    security_risk: SecurityRisk
    estimated_duration_minutes: float
    data_state: DataState = DataState.ML_PREDICTION
    explanation: List[Dict[str, Any]]
    confidence: str

class ForecastPoint(BaseModel):
    time_label: str
    target_hour: int
    minute_offset: int
    predicted_occupancy_rate: float
    predicted_available_spaces: int
    is_available: bool
    demand_level: DemandLevel

class ForecastResponse(BaseModel):
    parking_name: str
    current_time: str
    forecast_points: List[ForecastPoint]
    best_arrival_time: str
    recommendation_tip: str

# --- Recommendation Schemas ---

class RecommendationRequest(BaseModel):
    user_latitude: float
    user_longitude: float
    radius_meters: Optional[int] = 3000
    vehicle_type: VehicleType = VehicleType.FOUR_XL
    sort_by: SortBy = SortBy.SMART_SCORE
    arrival_time_offset_minutes: Optional[int] = 0
    price_sensitivity: Optional[float] = 1.0  # 1.0 = normal, 1.5 = high, 0.5 = low
    security_priority: Optional[float] = 1.0

class RecommendationResponse(BaseModel):
    total_candidates: int
    vehicle_type: VehicleType
    top_recommendation: Optional[ParkingPlace]
    ranked_places: List[ParkingPlace]
    scoring_weights: Dict[str, float]
    note: str

# --- Analytics & Health Schemas ---

class AnalyticsOverview(BaseModel):
    total_monitored_lots: int
    total_capacity: int
    average_occupancy_rate: float
    overall_available_spaces: int
    occupancy_by_type: Dict[str, float]
    hourly_trend: List[Dict[str, Any]]
    security_risk_breakdown: Dict[str, int]
    demand_distribution: Dict[str, int]
    dataset_version: str
    last_updated: str

class HealthCheckResponse(BaseModel):
    status: str
    version: str
    models_loaded: bool
    dataset_present: bool
    active_services: List[str]

# --- Availability Graph Schemas ---

class FacilityGraphPoint(BaseModel):
    id: str
    parking_name: str
    parking_type: str
    total_spaces: int
    occupied_spaces: int
    available_spaces: int
    occupancy_rate: float
    data_state: DataState
    is_monitored: bool
    hourly_rate: float
    security_risk: Optional[SecurityRisk] = None
    metro_station_nearby: Optional[str] = None

class AvailabilityGraphResponse(BaseModel):
    timestamp: str
    search_center: Dict[str, float]
    selected_hour: int
    facilities: List[FacilityGraphPoint]
    diurnal_curve: List[Dict[str, Any]]
    summary: Dict[str, Any]
