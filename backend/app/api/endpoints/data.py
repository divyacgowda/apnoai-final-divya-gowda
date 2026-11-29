"""
Data Ingestion, Profiling, and Preview Endpoints
All endpoints enforce session authentication and expose the shared official dataset.
"""
from typing import Any, Optional
# pyrefly: ignore[missing-import]
from fastapi import APIRouter, Header, HTTPException, Query, status
# pyrefly: ignore[missing-import]
from pydantic import BaseModel

from app.data_service import DataServiceError, data_service
from app.schema_detector import DatasetProfile
from app.session_manager import session_manager

router = APIRouter()

class PreviewResponse(BaseModel):
    row_count: int
    total_rows: int
    columns: list[str]
    rows: list[dict[str, Any]]

def get_authenticated_session(x_session_id: Optional[str]) -> str:
    """Helper to validate session header and ensure session is active."""
    if not x_session_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing required X-Session-ID header in request."
        )
    if not session_manager.validate_session(x_session_id):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid, unverified, or expired session token."
        )
    return x_session_id

@router.post("/upload", status_code=status.HTTP_403_FORBIDDEN)
async def upload_dataset(
    x_session_id: Optional[str] = Header(None, alias="X-Session-ID")
):
    """
    Rejects uploads because the official ApnoMart dataset is read-only.
    """
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The official ApnoMart dataset is read-only; uploads are disabled.",
        )
    finally:
        session_manager.release_request(session_id)

@router.get("/profile", response_model=DatasetProfile)
def get_dataset_profile(x_session_id: Optional[str] = Header(None, alias="X-Session-ID")):
    """
    Retrieves the schema profile and data quality audit for the active session's dataset.
    """
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        profile = data_service.get_profile(session_id)
        if not profile:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No dataset has been uploaded for this session."
            )
        return profile
    finally:
        session_manager.release_request(session_id)

@router.get("/preview", response_model=PreviewResponse)
def get_dataset_preview(
    limit: int = Query(15, ge=1, le=100),
    x_session_id: Optional[str] = Header(None, alias="X-Session-ID")
):
    """
    Returns the top N rows (default 15) from the session's dataset for table preview.
    """
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        profile = data_service.get_profile(session_id)
        if not profile:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No dataset has been uploaded for this session."
            )

        rows = data_service.get_preview(session_id, limit=limit)
        columns = [col.name for col in profile.columns]

        return PreviewResponse(
            row_count=len(rows),
            total_rows=profile.row_count,
            columns=columns,
            rows=rows
        )
    except DataServiceError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    finally:
        session_manager.release_request(session_id)

@router.delete("", status_code=status.HTTP_403_FORBIDDEN)
def delete_dataset(x_session_id: Optional[str] = Header(None, alias="X-Session-ID")):
    """
    Rejects deletion because the official ApnoMart dataset is read-only.
    """
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The official ApnoMart dataset is read-only; deletion is disabled.",
        )
    finally:
        session_manager.release_request(session_id)
