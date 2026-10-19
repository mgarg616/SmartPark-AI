"""
Recommendation Engine Endpoint
"""

from fastapi import APIRouter, HTTPException
from app.models.schemas import RecommendationRequest, RecommendationResponse
from app.services.recommendation_service import recommendation_service

router = APIRouter()

@router.post("", response_model=RecommendationResponse)
def get_recommendations(req: RecommendationRequest):
    try:
        response = recommendation_service.get_recommendations(req)
        return response
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Recommendation computation failed: {str(e)}"
        )
