"""
Verified Metro Transit Service for SmartPark AI
Computes precise walking distance to verified rapid transit stations.
Strictly distinguishes:
- Station within walking radius (e.g. "Rajiv Chowk Metro, 380m")
- Station not nearby ("Metro not available nearby: nearest is 2.4 km away")
- Region without metro coverage ("Metro data unavailable for this region")
"""

import os
import json
import math
from typing import Dict, Any, List, Optional
from app.models.schemas import MetroInfo

CONFIG_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "data", "metro_stations.json")
)

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculates great-circle distance between two coordinates in meters."""
    R = 6371000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = math.sin(delta_phi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(R * c, 1)

class MetroService:
    def __init__(self, data_path: str = CONFIG_PATH):
        self.data_path = data_path
        self.stations: List[Dict[str, Any]] = []
        self.default_radius = 1200  # meters walking radius threshold
        self.walking_speed = 80.0   # meters/min (4.8 km/h standard pedestrian pace)
        self.load_data()

    def load_data(self):
        if os.path.exists(self.data_path):
            try:
                with open(self.data_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.stations = data.get("stations", [])
                    self.default_radius = data.get("walking_radius_default_meters", 1200)
                    self.walking_speed = data.get("walking_speed_meters_per_minute", 80.0)
            except Exception as e:
                print(f"Warning: Failed to load metro stations dataset: {e}")
                self.stations = []
        else:
            print(f"Warning: Metro stations dataset not found at {self.data_path}")
            self.stations = []

    def find_nearest_metro(
        self,
        latitude: float,
        longitude: float,
        max_radius_meters: Optional[int] = None
    ) -> MetroInfo:
        radius_threshold = max_radius_meters or self.default_radius

        if not self.stations:
            return MetroInfo(
                has_metro_nearby=False,
                is_coverage_available=False,
                status_message="Metro data unavailable for this region",
                lines=[]
            )

        # Calculate distances to all stations
        closest_station = None
        min_dist = float("inf")

        for station in self.stations:
            s_lat = station["latitude"]
            s_lon = station["longitude"]
            dist = haversine_distance(latitude, longitude, s_lat, s_lon)
            if dist < min_dist:
                min_dist = dist
                closest_station = station

        # If min distance to any station is > 45,000m (45km), region is outside covered metro network
        if min_dist > 45000.0 or not closest_station:
            return MetroInfo(
                has_metro_nearby=False,
                is_coverage_available=False,
                status_message="Metro data unavailable for this region",
                lines=[]
            )

        # Region has a metro network, check if station is within walking radius
        if min_dist <= radius_threshold:
            walk_mins = max(1, int(round(min_dist / self.walking_speed)))
            lines = closest_station.get("lines", [])
            lines_str = " / ".join(lines) if lines else closest_station.get("network", "Metro")
            return MetroInfo(
                has_metro_nearby=True,
                station_name=closest_station["name"],
                network=closest_station.get("network"),
                lines=lines,
                distance_meters=round(min_dist, 1),
                walking_time_minutes=walk_mins,
                is_coverage_available=True,
                status_message=f"Verified Metro Station ({lines_str}) within {int(min_dist)}m (~{walk_mins} min walk)",
                source_url=closest_station.get("source_url")
            )
        else:
            # Station is outside configured walking distance
            km_dist = round(min_dist / 1000.0, 1)
            station_name = closest_station["name"]
            return MetroInfo(
                has_metro_nearby=False,
                station_name=station_name,
                network=closest_station.get("network"),
                lines=closest_station.get("lines", []),
                distance_meters=round(min_dist, 1),
                walking_time_minutes=int(round(min_dist / self.walking_speed)),
                is_coverage_available=True,
                status_message=f"Metro not available nearby (nearest: {station_name} is {km_dist} km away, exceeds {int(radius_threshold)}m walking radius)",
                source_url=closest_station.get("source_url")
            )

metro_service = MetroService()
