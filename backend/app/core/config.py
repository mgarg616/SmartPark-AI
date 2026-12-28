"""
Application Configuration Settings for SmartPark AI Backend
"""

import os
from pydantic import BaseModel

class Settings(BaseModel):
    PROJECT_NAME: str = "SmartPark AI"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    
    # Host & Port
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))
    
    # Geospatial APIs
    OVERPASS_API_URL: str = os.getenv("OVERPASS_API_URL", "https://overpass-api.de/api/interpreter")
    NOMINATIM_API_URL: str = os.getenv("NOMINATIM_API_URL", "https://nominatim.openstreetmap.org/search")
    NOMINATIM_REVERSE_URL: str = os.getenv("NOMINATIM_REVERSE_URL", "https://nominatim.openstreetmap.org/reverse")
    NOMINATIM_USER_AGENT: str = os.getenv("NOMINATIM_USER_AGENT", "SmartParkAI/1.0 (academic-research-bot)")
    
    # Geospatial Defaults (Delhi / NCR region)
    DEFAULT_LATITUDE: float = float(os.getenv("DEFAULT_LATITUDE", "28.6139"))
    DEFAULT_LONGITUDE: float = float(os.getenv("DEFAULT_LONGITUDE", "77.2090"))
    DEFAULT_RADIUS_METERS: int = int(os.getenv("DEFAULT_RADIUS_METERS", "3000"))
    MAX_RADIUS_METERS: int = int(os.getenv("MAX_RADIUS_METERS", "15000"))
    
    # Security / Dev Flags
    # Keep false in production so password-reset tokens are never returned in HTTP responses.
    DEV_EXPOSE_RESET_TOKEN: bool = os.getenv("DEV_EXPOSE_RESET_TOKEN", "false").strip().lower() in ("1", "true", "yes")
    
    # CORS (explicit origins only — wildcard "*" cannot be used safely with allow_credentials=True)
    BACKEND_CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://localhost:4173,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:4173,http://127.0.0.1:5173",
        ).split(",")
        if origin.strip() and origin.strip() != "*"
    ]
    
    # Paths
    BASE_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    SAVED_MODELS_DIR: str = os.path.join(os.path.dirname(__file__), "..", "..", "ml", "saved_models")
    DATASET_PATH: str = (
        os.path.join(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")), "smartpark_synthetic_dataset.csv")
        if os.path.exists(os.path.join(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")), "smartpark_synthetic_dataset.csv"))
        else os.path.join(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")), "smartpark_dataset.csv")
    )

settings = Settings()
if not os.path.exists(settings.DATASET_PATH):
    # Dynamic fallback check
    for fname in ("smartpark_synthetic_dataset.csv", "smartpark_dataset.csv"):
        candidate = os.path.join(settings.BASE_DIR, fname)
        if os.path.exists(candidate):
            settings.DATASET_PATH = candidate
            break
