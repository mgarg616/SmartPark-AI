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
    DEFAULT_LATITUDE: float = 28.6139
    DEFAULT_LONGITUDE: float = 77.2090
    DEFAULT_RADIUS_METERS: int = 3000
    MAX_RADIUS_METERS: int = 15000
    
    # CORS
    BACKEND_CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "*"
    ]
    
    # Paths
    BASE_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    SAVED_MODELS_DIR: str = os.path.join(os.path.dirname(__file__), "..", "..", "ml", "saved_models")
    DATASET_PATH: str = os.path.join(BASE_DIR, "smartpark_synthetic_dataset.csv")

settings = Settings()
