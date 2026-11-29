"""
ApnoMart — Executive Intelligence Platform
FastAPI Application Entry Point
"""
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import AsyncIterator, Optional
# pyrefly: ignore[missing-import]
from fastapi import FastAPI, Header, HTTPException, status
# pyrefly: ignore[missing-import]
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore[missing-import]
from pydantic import BaseModel

from app.config import settings
from app.data_service import DataServiceError, data_service
from app.session_manager import session_manager
from app.api.endpoints.data import router as data_router
from app.api.endpoints.analytics import router as analytics_router

logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    try:
        data_service.load_official_dataset()
    except DataServiceError as exc:
        logger.error("Official ApnoMart dataset is unavailable: %s", exc)
    yield

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Enterprise Business Intelligence & Executive Analytics API for ApnoMart",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Enforce restricted development CORS policies
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Register data ingestion and profiling endpoints
app.include_router(data_router, prefix="/api/data", tags=["Data Ingestion & Profiling"])
# Register executive analytics endpoints
app.include_router(analytics_router, prefix="/api/analytics", tags=["Executive Analytics"])

class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    environment: str
    timestamp: str

class ReadinessResponse(BaseModel):
    ready: bool
    dataset_available: bool
    message: str

class SessionCreateResponse(BaseModel):
    session_id: str
    created_at: str
    expires_in_seconds: int

class SessionValidateResponse(BaseModel):
    valid: bool
    session_id: Optional[str]
    message: str

@app.get("/health", response_model=HealthResponse, tags=["Diagnostics"])
def health_check():
    """
    Diagnostic health probe verifying server readiness and environment metadata.
    """
    return HealthResponse(
        status="healthy",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment="development",
        timestamp=datetime.now(timezone.utc).isoformat()
    )

@app.get("/ready", response_model=ReadinessResponse, tags=["Diagnostics"])
def readiness_check():
    """Reports whether the official ApnoMart dataset is ready for analytics."""
    if not data_service.official_dataset_available:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                data_service.official_dataset_error
                or "Official ApnoMart dataset is unavailable."
            ),
        )

    return ReadinessResponse(
        ready=True,
        dataset_available=True,
        message="Official ApnoMart dataset is ready.",
    )

@app.post("/api/session/create", response_model=SessionCreateResponse, status_code=status.HTTP_201_CREATED, tags=["Session"])
def create_session():
    """
    Issues a cryptographically secure 256-bit session token.
    Browser clients must present this token in the `X-Session-ID` header.
    Arbitrary or unverified client IDs will be rejected.
    """
    metadata = session_manager.create_session()
    return SessionCreateResponse(
        session_id=metadata.session_id,
        created_at=datetime.fromtimestamp(metadata.created_at, timezone.utc).isoformat(),
        expires_in_seconds=settings.SESSION_TTL_SECONDS
    )

@app.get("/api/session/validate", response_model=SessionValidateResponse, tags=["Session"])
def validate_session(x_session_id: Optional[str] = Header(None, alias="X-Session-ID")):
    """
    Validates an active session token provided via the `X-Session-ID` header.
    Refreshes the session's activity timestamp if valid.
    """
    if not x_session_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing X-Session-ID header in request."
        )
        
    is_valid = session_manager.validate_session(x_session_id)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid, unverified, or expired session token."
        )
        
    session_manager.touch_session(x_session_id)
    return SessionValidateResponse(
        valid=True,
        session_id=x_session_id,
        message="Session authenticated and active."
    )
