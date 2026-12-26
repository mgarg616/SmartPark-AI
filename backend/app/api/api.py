"""
Main API Router for SmartPark AI
"""

from fastapi import APIRouter
from app.api.endpoints import health, discovery, prediction, recommendations, analytics, metro, auth

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health"])
api_router.include_router(discovery.router, prefix="/discovery", tags=["Discovery"])
api_router.include_router(prediction.router, prefix="/prediction", tags=["Prediction"])
api_router.include_router(recommendations.router, prefix="/recommendations", tags=["Recommendations"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
api_router.include_router(metro.router, prefix="/metro", tags=["Metro"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
