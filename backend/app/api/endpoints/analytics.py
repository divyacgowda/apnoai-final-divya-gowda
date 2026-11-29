"""
Executive Analytics API Endpoints
Provides real-time multi-dimensional aggregations and cross-filtering for the executive overview.
"""
from fastapi import APIRouter, Header, HTTPException, status

from app.analytics_service import (
    AIInsightsResponse,
    CustomerIntelligenceResponse,
    ExecutiveFilterRequest,
    ExecutiveOverviewResponse,
    ProductDrilldownRequest,
    ProductDrilldownResponse,
    ProfitabilityResponse,
    RegionalPerformanceResponse,
    RevenueResponse,
    executive_analytics_service,
)
from app.data_service import data_service
from app.session_manager import session_manager

router = APIRouter()

def get_authenticated_session(x_session_id: str | None) -> str:
    """Helper to authenticate active session token."""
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

@router.post("/executive", response_model=ExecutiveOverviewResponse)
def get_executive_overview(
    filters: ExecutiveFilterRequest | None = None,
    x_session_id: str | None = Header(None, alias="X-Session-ID")
):
    """
    Computes executive KPI metrics and cross-filtered chart aggregations
    from the authenticated session's isolated Parquet dataset.
    """
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        df = data_service.get_dataset(session_id)
        if df is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active dataset uploaded for this session. Please upload a dataset first."
            )

        if filters is None:
            filters = ExecutiveFilterRequest()

        try:
            overview = executive_analytics_service.compute_executive_overview(df, filters)
            return overview
        except ValueError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(e)
            )
        except Exception as e:  # noqa: BLE001 - Preserve the existing 500 fallback for unexpected analytics failures.
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Analytics computation error: {e}"
            )
    finally:
        session_manager.release_request(session_id)

@router.post("/revenue", response_model=RevenueResponse)
def get_revenue_intelligence(
    filters: ExecutiveFilterRequest | None = None,
    x_session_id: str | None = Header(None, alias="X-Session-ID"),
):
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        df = data_service.get_dataset(session_id)
        if df is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active dataset uploaded for this session. Please upload a dataset first.",
            )

        if filters is None:
            filters = ExecutiveFilterRequest()

        try:
            return executive_analytics_service.compute_revenue(df, filters)
        except ValueError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(e),
            )
        except Exception as e:  # noqa: BLE001 - Preserve the existing 500 fallback for unexpected analytics failures.
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Analytics computation error: {e}",
            )
    finally:
        session_manager.release_request(session_id)

@router.post("/profitability", response_model=ProfitabilityResponse)
def get_profitability_deep_dive(
    filters: ExecutiveFilterRequest | None = None,
    x_session_id: str | None = Header(None, alias="X-Session-ID"),
):
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        df = data_service.get_dataset(session_id)
        if df is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active dataset uploaded for this session. Please upload a dataset first.",
            )

        if filters is None:
            filters = ExecutiveFilterRequest()

        try:
            return executive_analytics_service.compute_profitability(df, filters)
        except ValueError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(e),
            )
        except Exception as e:  # noqa: BLE001 - Preserve the existing 500 fallback for unexpected analytics failures.
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Analytics computation error: {e}",
            )
    finally:
        session_manager.release_request(session_id)

@router.post("/customer-intelligence", response_model=CustomerIntelligenceResponse)
def get_customer_intelligence(
    filters: ExecutiveFilterRequest | None = None,
    x_session_id: str | None = Header(None, alias="X-Session-ID"),
):
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        df = data_service.get_dataset(session_id)
        if df is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active dataset uploaded for this session. Please upload a dataset first.",
            )

        try:
            return executive_analytics_service.compute_customer_intelligence(
                df, filters or ExecutiveFilterRequest()
            )
        except ValueError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(e),
            )
        except Exception as e:  # noqa: BLE001 - Preserve the existing 500 fallback for unexpected analytics failures.
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Analytics computation error: {e}",
            )
    finally:
        session_manager.release_request(session_id)

@router.post("/regional-performance", response_model=RegionalPerformanceResponse)
def get_regional_performance(
    filters: ExecutiveFilterRequest | None = None,
    x_session_id: str | None = Header(None, alias="X-Session-ID"),
):
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        df = data_service.get_dataset(session_id)
        if df is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active dataset uploaded for this session. Please upload a dataset first.",
            )

        try:
            return executive_analytics_service.compute_regional_performance(
                df, filters or ExecutiveFilterRequest()
            )
        except ValueError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(e),
            )
        except Exception as e:  # noqa: BLE001 - Preserve the existing 500 fallback for unexpected analytics failures.
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Analytics computation error: {e}",
            )
    finally:
        session_manager.release_request(session_id)

@router.post("/ai-insights", response_model=AIInsightsResponse)
def get_ai_business_insights(
    filters: ExecutiveFilterRequest | None = None,
    x_session_id: str | None = Header(None, alias="X-Session-ID"),
):
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        df = data_service.get_dataset(session_id)
        if df is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active dataset uploaded for this session. Please upload a dataset first.",
            )

        try:
            return executive_analytics_service.compute_ai_insights(
                df, filters or ExecutiveFilterRequest()
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=str(exc),
            )
        except Exception as exc:  # noqa: BLE001 - Match existing analytics endpoint error handling.
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Analytics computation error: {exc}",
            )
    finally:
        session_manager.release_request(session_id)

@router.post("/product-drilldown", response_model=ProductDrilldownResponse)
def get_product_drilldown(
    request: ProductDrilldownRequest,
    x_session_id: str | None = Header(None, alias="X-Session-ID"),
):
    session_id = get_authenticated_session(x_session_id)
    session_manager.acquire_request(session_id)

    try:
        df = data_service.get_dataset(session_id)
        if df is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active dataset uploaded for this session. Please upload a dataset first.",
            )

        try:
            return executive_analytics_service.compute_product_drilldown(df, request)
        except ValueError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(e),
            )
        except Exception as e:  # noqa: BLE001 - Preserve the existing 500 fallback for unexpected analytics failures.
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Analytics computation error: {e}",
            )
    finally:
        session_manager.release_request(session_id)
