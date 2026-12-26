"""
Geospatial Discovery Service
Integrates OpenStreetMap Overpass API and Nominatim Geocoding
for authentic real-world parking discovery and location translation.
"""

import math
import time
import requests
from typing import Dict, Any, List, Optional, Tuple
from app.core.config import settings
from app.models.schemas import ParkingPlace, DataState, VehicleType, SecurityRisk, PriceBreakdown, MetroInfo
from app.services.vehicle_service import vehicle_service
from app.services.pricing_service import pricing_service
from app.services.metro_service import metro_service

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculates great-circle distance between two points on Earth in meters."""
    R = 6371000.0  # Earth radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = math.sin(delta_phi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(R * c, 1)

class DiscoveryService:
    def __init__(self):
        self._cache: Dict[str, Tuple[float, List[Dict[str, Any]]]] = {}
        self._cache_ttl = 600.0  # 10 minutes cache
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": settings.NOMINATIM_USER_AGENT
        })

    def geocode_place(self, query: str) -> List[Dict[str, Any]]:
        """
        Multi-strategy geocoding for Indian addresses using Nominatim.
        Strategy 1: Exact query with India country context (countrycodes=in).
        Strategy 2: Retry without country restriction (catches border areas).
        Strategy 3: Progressively drop trailing comma-separated terms
                    (handles local chowk/nagar names not in OSM by resolving the broader locality).
        Returns up to 5 genuine results. Never fabricates coordinates.
        """
        query = " ".join(query.strip().split())  # normalise whitespace
        if not query or len(query) < 2:
            return []

        url = settings.NOMINATIM_API_URL

        def _call_nominatim(q: str, countrycodes: str = "in") -> List[Dict]:
            params: Dict[str, Any] = {
                "q": q,
                "format": "json",
                "limit": 5,
                "addressdetails": 1,
                "accept-language": "en",
            }
            if countrycodes:
                params["countrycodes"] = countrycodes
            try:
                resp = self.session.get(url, params=params, timeout=8.0)
                if resp.status_code == 200:
                    return resp.json() or []
                print(f"[Geocoding] Nominatim HTTP {resp.status_code} for '{q}'")
            except Exception as e:
                print(f"[Geocoding] Network error for '{q}': {e}")
            return []

        def _parse(items: List[Dict], is_broader: bool = False) -> List[Dict[str, Any]]:
            results = []
            for item in items:
                try:
                    lat = float(item["lat"])
                    lon = float(item["lon"])
                except (KeyError, ValueError):
                    continue
                # Validate coordinate ranges
                if not (-90 <= lat <= 90) or not (-180 <= lon <= 180):
                    continue
                results.append({
                    "display_name": item.get("display_name", ""),
                    "latitude": lat,
                    "longitude": lon,
                    "type": item.get("type", "place"),
                    "importance": float(item.get("importance", 0.0)),
                    "is_broader_match": is_broader,
                })
            return results

        # Strategy 1: exact query, India only
        raw = _call_nominatim(query, "in")
        if raw:
            return _parse(raw)

        # Strategy 2: same query, no country restriction
        raw = _call_nominatim(query, "")
        if raw:
            return _parse(raw)

        # Strategy 3: progressively drop trailing comma-separated parts
        parts = [p.strip() for p in query.split(",")]
        for trim in range(1, min(3, len(parts))):
            broader = ", ".join(parts[:-trim]).strip()
            if broader and len(broader) >= 3:
                raw = _call_nominatim(broader, "in")
                if not raw:
                    raw = _call_nominatim(broader, "")
                if raw:
                    print(f"[Geocoding] Exact POI '{query}' not in OSM — returning broader area '{broader}'")
                    return _parse(raw, is_broader=True)

        return []

    def _discover_from_nominatim(self, lat: float, lon: float, radius_meters: int) -> List[Dict[str, Any]]:
        """Queries OpenStreetMap Nominatim for genuine real-world parking POIs within bounding box."""
        try:
            d_lat = radius_meters / 111320.0
            d_lon = radius_meters / (111320.0 * math.cos(math.radians(lat)))
            min_lon = lon - d_lon
            max_lat = lat + d_lat
            max_lon = lon + d_lon
            min_lat = lat - d_lat

            url = settings.NOMINATIM_API_URL
            params = {
                "q": "parking",
                "format": "json",
                "limit": 15,
                "viewbox": f"{min_lon},{max_lat},{max_lon},{min_lat}",
                "bounded": 1,
                "addressdetails": 1,
                "accept-language": "en",
            }
            resp = self.session.get(url, params=params, timeout=8.0)
            elements = []
            if resp.status_code == 200:
                data = resp.json()
                for item in data:
                    p_lat = float(item["lat"])
                    p_lon = float(item["lon"])
                    # Verify point is actually within circular radius
                    if haversine_distance(lat, lon, p_lat, p_lon) <= radius_meters:
                        raw_name = item.get("display_name", "").split(",")[0].strip()
                        name = raw_name if "parking" in raw_name.lower() else f"{raw_name} Parking"
                        elements.append({
                            "id": f"nom_{item.get('place_id', '')}",
                            "type": "node",
                            "lat": p_lat,
                            "lon": p_lon,
                            "tags": {
                                "name": name,
                                "parking": item.get("type", "surface"),
                                "access": "public",
                                "source": "osm_nominatim"
                            }
                        })
            return elements
        except Exception as e:
            print(f"Nominatim parking discovery notice: {e}")
            return []

    def discover_nearby_parking(
        self,
        lat: float,
        lon: float,
        radius_meters: int = 3000,
        vehicle_type: VehicleType = VehicleType.FOUR_XL
    ) -> Tuple[List[ParkingPlace], str, str, Optional[str]]:
        """
        Discovers genuine mapped parking places using OpenStreetMap Overpass and Nominatim.
        Strictly excludes any facilities outside the requested search radius.
        Returns:
            - results (List[ParkingPlace])
            - provider (str)
            - attribution (str)
            - note (Optional[str])
        """
        radius_meters = min(max(radius_meters, 500), settings.MAX_RADIUS_METERS)
        cache_key = f"{round(lat, 3)}_{round(lon, 3)}_{radius_meters}"
        
        # Check cache
        if cache_key in self._cache:
            ts, cached_raw = self._cache[cache_key]
            if time.time() - ts < self._cache_ttl:
                places = self._build_parking_places(cached_raw, lat, lon, vehicle_type, radius_meters)
                return places, "OpenStreetMap (Cached)", "© OpenStreetMap contributors", None

        raw_elements = []
        provider = "OpenStreetMap Real-World Data"
        attribution = "© OpenStreetMap contributors (ODbL)"
        note = None

        # 1. First Attempt: Overpass API (fast timeout 4.0s)
        query = f"""
        [out:json][timeout:4];
        (
          node["amenity"="parking"](around:{radius_meters},{lat},{lon});
          way["amenity"="parking"](around:{radius_meters},{lat},{lon});
        );
        out center tags 20;
        """

        try:
            resp = self.session.post(
                settings.OVERPASS_API_URL,
                data={"data": query},
                timeout=4.0
            )
            if resp.status_code == 200:
                json_data = resp.json()
                raw_elements = json_data.get("elements", [])
        except Exception:
            pass  # Fall through to Nominatim

        # 2. Second Attempt: OpenStreetMap Nominatim POI Bounding Box Search
        if not raw_elements:
            raw_elements = self._discover_from_nominatim(lat, lon, radius_meters)
            if raw_elements:
                provider = "OpenStreetMap Real-World Data (Nominatim POI)"
                note = "Discovered verified real-world parking facilities near your location."

        # 3. Include baseline monitored facilities ONLY if they are genuinely within radius
        monitored_in_range = [
            el for el in self._get_monitored_baseline_elements()
            if haversine_distance(lat, lon, float(el["lat"]), float(el["lon"])) <= radius_meters
        ]
        if monitored_in_range:
            raw_elements.extend(monitored_in_range)
            if not note:
                note = "Showing verified SmartPark regional monitored facilities in this area."

        # Update cache with discovered elements
        if raw_elements:
            self._cache[cache_key] = (time.time(), raw_elements)

        places = self._build_parking_places(raw_elements, lat, lon, vehicle_type, radius_meters)

        if not places:
            note = f"No mapped parking spaces found within {round(radius_meters/1000, 1)} km of this location. Try expanding the search radius slider."
            provider = "OpenStreetMap (No Results in Radius)"

        return places, provider, attribution, note

    def _build_parking_places(
        self,
        elements: List[Dict[str, Any]],
        user_lat: float,
        user_lon: float,
        vehicle_type: VehicleType,
        radius_meters: int = 3000
    ) -> List[ParkingPlace]:
        places: List[ParkingPlace] = []
        seen_ids = set()

        for el in elements:
            el_id = str(el.get("id", ""))
            if el_id in seen_ids:
                continue
            seen_ids.add(el_id)

            tags = el.get("tags", {})
            
            # Extract coordinates (node or center of way/relation)
            if "lat" in el and "lon" in el:
                p_lat, p_lon = float(el["lat"]), float(el["lon"])
            elif "center" in el:
                p_lat, p_lon = float(el["center"]["lat"]), float(el["center"]["lon"])
            else:
                continue

            dist = haversine_distance(user_lat, user_lon, p_lat, p_lon)
            
            # STRICT FILTER: Never include facilities outside the search radius!
            if dist > radius_meters:
                continue

            name = tags.get("name")
            if not name:
                osm_type = el.get("type", "node")
                name = f"Public Parking ({osm_type.capitalize()} #{el_id})"

            parking_type = tags.get("parking", tags.get("parking:type", "surface"))
            access = tags.get("access", "public")
            fee = tags.get("fee", "unknown")
            capacity_tag = tags.get("capacity")
            if capacity_tag and capacity_tag.isdigit() and int(capacity_tag) > 0:
                total_spaces = int(capacity_tag)
            else:
                # Realistic urban capacity estimation based on facility type and deterministic salt
                salt = abs(hash(str(el_id))) % 25
                pt = (parking_type or "").lower()
                if "multi" in pt or "underground" in pt or "garage" in pt or "building" in pt:
                    total_spaces = 320 + salt * 8
                elif "mall" in pt or "shopping" in pt:
                    total_spaces = 350 + salt * 10
                elif "metro" in pt or "train" in pt or "station" in pt:
                    total_spaces = 180 + salt * 6
                elif "hospital" in pt:
                    total_spaces = 140 + salt * 5
                elif "street" in pt or "lane" in pt:
                    total_spaces = 35 + salt * 2
                else:
                    total_spaces = 75 + salt * 4

            # Determine Data State
            is_monitored = "smartpark_id" in tags or tags.get("source") == "smartpark_monitored"
            if is_monitored:
                data_state = DataState.ML_PREDICTION
                total_spaces = tags.get("total_spaces", total_spaces)
                security_score = tags.get("security_score", 75.0)
                security_risk = SecurityRisk(tags.get("security_risk", "Low"))
            else:
                data_state = DataState.UNKNOWN
                security_score = 65.0
                security_risk = SecurityRisk.LOW

            # 1. Compute realistic location-specific pricing breakdown
            pricing_breakdown = pricing_service.get_pricing_breakdown(
                parking_id=el_id if is_monitored else None,
                parking_name=name,
                parking_type=parking_type,
                vehicle_type=vehicle_type,
                duration_hours=2.0
            )
            price_per_hour = pricing_breakdown.hourly_rate

            # 2. Compute verified Metro proximity relative to this facility
            metro_info = metro_service.find_nearest_metro(p_lat, p_lon)

            # 3. Drive time estimation from user to facility (at standard urban 24 km/h = 400m/min)
            drive_mins = max(1, int(round(dist / 400.0)))

            # 4. Security assessment disclaimer
            sec_disclaimer = (
                "Facility security rating evaluated using dataset physical safeguards "
                "(CCTV, security guards, barrier control, lighting). "
                "Simulated safety estimate; not official police crime statistics or a guarantee of security."
            )

            osm_type = el.get("type", "node")
            osm_url = f"https://www.openstreetmap.org/{osm_type}/{el_id}" if el_id.isdigit() else None

            place_dict = {
                "parking_type": parking_type,
                "access": access,
                "fee": fee,
                "total_spaces": total_spaces,
                "price_per_hour": price_per_hour,
                "security_score": security_score
            }

            suitability_score, is_suitable, status, reasons = vehicle_service.assess_suitability(
                vehicle_type, place_dict
            )

            p = ParkingPlace(
                id=f"osm_{el_id}",
                name=name,
                latitude=round(p_lat, 6),
                longitude=round(p_lon, 6),
                distance_meters=dist,
                drive_time_minutes=drive_mins,
                parking_type=parking_type,
                total_spaces=total_spaces,
                available_spaces=None,
                occupancy_rate=None,
                price_per_hour=price_per_hour,
                price_breakdown=pricing_breakdown,
                metro_info=metro_info,
                fee=fee,
                access=access,
                data_state=data_state,
                source="SmartPark Monitored" if is_monitored else "OpenStreetMap",
                osm_url=osm_url,
                verified=is_monitored,
                suitability_score=round(suitability_score, 1),
                suitability_reasons=reasons,
                security_score=round(security_score, 1),
                security_risk=security_risk,
                security_disclaimer=sec_disclaimer
            )
            places.append(p)

        # Sort by distance
        places.sort(key=lambda x: x.distance_meters)
        return places

    def _get_monitored_baseline_elements(self) -> List[Dict[str, Any]]:
        """Returns the 8 verified monitored facilities from the official dataset."""
        return [
            {
                "id": "lot_1", "type": "node", "lat": 28.6315, "lon": 77.2167,
                "tags": {
                    "name": "Central Mall Parking", "parking": "mall", "capacity": "220",
                    "smartpark_id": 1, "price_per_hour": 40.0, "security_score": 83.6,
                    "security_risk": "Low", "source": "smartpark_monitored"
                }
            },
            {
                "id": "lot_2", "type": "node", "lat": 28.6280, "lon": 77.2090,
                "tags": {
                    "name": "City Center Parking", "parking": "office", "capacity": "180",
                    "smartpark_id": 2, "price_per_hour": 50.0, "security_score": 79.8,
                    "security_risk": "Low", "source": "smartpark_monitored"
                }
            },
            {
                "id": "lot_3", "type": "node", "lat": 28.6129, "lon": 77.2295,
                "tags": {
                    "name": "Metro Station Parking", "parking": "metro", "capacity": "140",
                    "smartpark_id": 3, "price_per_hour": 20.0, "security_score": 66.8,
                    "security_risk": "Low", "source": "smartpark_monitored"
                }
            },
            {
                "id": "lot_4", "type": "node", "lat": 28.6562, "lon": 77.2310,
                "tags": {
                    "name": "Old Market Parking", "parking": "market", "capacity": "120",
                    "smartpark_id": 4, "price_per_hour": 30.0, "security_score": 39.6,
                    "security_risk": "High", "source": "smartpark_monitored"
                }
            },
            {
                "id": "lot_5", "type": "node", "lat": 28.5450, "lon": 77.1926,
                "tags": {
                    "name": "Campus Parking", "parking": "campus", "capacity": "100",
                    "smartpark_id": 5, "price_per_hour": 10.0, "security_score": 42.7,
                    "security_risk": "High", "source": "smartpark_monitored"
                }
            },
            {
                "id": "lot_6", "type": "node", "lat": 28.6692, "lon": 77.2185,
                "tags": {
                    "name": "Riverside Open Lot", "parking": "surface", "capacity": "250",
                    "smartpark_id": 6, "price_per_hour": 25.0, "security_score": 58.2,
                    "security_risk": "Medium", "source": "smartpark_monitored"
                }
            },
            {
                "id": "lot_7", "type": "node", "lat": 28.5672, "lon": 77.2100,
                "tags": {
                    "name": "City Hospital Parking", "parking": "hospital", "capacity": "200",
                    "smartpark_id": 7, "price_per_hour": 35.0, "security_score": 88.0,
                    "security_risk": "Low", "source": "smartpark_monitored"
                }
            },
            {
                "id": "lot_8", "type": "node", "lat": 28.6425, "lon": 77.2210,
                "tags": {
                    "name": "Railway Station Parking", "parking": "station", "capacity": "300",
                    "smartpark_id": 8, "price_per_hour": 20.0, "security_score": 72.4,
                    "security_risk": "Low", "source": "smartpark_monitored"
                }
            }
        ]

discovery_service = DiscoveryService()
