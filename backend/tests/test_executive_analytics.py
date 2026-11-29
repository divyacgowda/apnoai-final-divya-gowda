"""
Automated Unit and Integration Tests for Phase 3:
Executive Overview & Interactive Analytics Engine.
"""
# pyrefly: ignore[missing-import]
import pytest
# pyrefly: ignore[missing-import]
from fastapi.testclient import TestClient
import pandas as pd

from app.config import settings
from app.main import app
from app.session_manager import session_manager
from app.analytics_service import ExecutiveFilterRequest, executive_analytics_service
from app.data_service import data_service
from tests.dataset_test_helpers import clear_test_dataset, install_test_csv

client = TestClient(app)

@pytest.fixture(autouse=True)
def clean_test_sessions():
    """Ensure a clean testing session state before and after each test."""
    yield
    session_manager.cleanup_expired_sessions(custom_ttl=0)

def create_authenticated_session() -> str:
    """Helper to create and return a valid session token."""
    res = client.post("/api/session/create")
    assert res.status_code == 201
    return res.json()["session_id"]

def upload_sample_csv(session_id: str, csv_content: str, filename: str = "test.csv"):
    """Installs synthetic shared data for analytics without using upload routes."""
    return install_test_csv(csv_content, filename)

def test_executive_analytics_requires_session():
    """Analytics calls without X-Session-ID must return 400."""
    res = client.post("/api/analytics/executive", json={})
    assert res.status_code == 400

def test_executive_analytics_requires_valid_token():
    """Analytics calls with forged tokens must return 401."""
    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": "invalid_token_999"},
        json={}
    )
    assert res.status_code == 401

def test_executive_analytics_no_dataset_uploaded():
    """Analytics call before dataset upload returns 404."""
    clear_test_dataset()
    session_id = create_authenticated_session()
    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": session_id},
        json={}
    )
    assert res.status_code == 404
    assert "upload a dataset first" in res.json()["detail"].lower()

def test_kpi_calculations_and_weighted_margin():
    """
    Verifies that:
    1. Total Sales = SUM(Sales)
    2. Total Profit = SUM(Profit)
    3. Total Orders = DISTINCTCOUNT(Order_ID)
    4. Overall Profit Margin = SUM(Profit) / SUM(Sales), NOT unweighted average of margins
    5. Average Order Value = SUM(Sales) / DISTINCTCOUNT(Order_ID)
    """
    session_id = create_authenticated_session()
    # Row 1: Sales=100, Profit=10 (Margin=10%)
    # Row 2: Sales=10,  Profit=5  (Margin=50%)
    # Unweighted average of margins = (10 + 50) / 2 = 30%
    # Correct weighted overall margin = (10 + 5) / (100 + 10) = 15 / 110 = 13.64%
    csv_content = (
        "Order_ID,Order_Date,Category,Region,Customer_Segment,Sales,Profit\n"
        "ORD1,2026-06-01,Tech,North,Consumer,100,10\n"
        "ORD2,2026-06-02,Office,South,Corporate,10,5\n"
    )
    upload_sample_csv(session_id, csv_content)

    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": session_id},
        json={}
    )
    assert res.status_code == 200
    data = res.json()
    kpis = data["kpis"]

    assert kpis["total_sales"] == 110.0
    assert kpis["total_profit"] == 15.0
    assert kpis["total_orders"] == 2
    # Verify weighted margin vs unweighted average
    assert kpis["overall_profit_margin"] == 13.64
    assert kpis["overall_profit_margin"] != 30.0
    # AOV: 110 / 2 = 55.0
    assert kpis["average_order_value"] == 55.0

def test_distinct_order_count_with_multiline_orders():
    """Distinct count of Order_ID must correctly count distinct orders when multiple lines share Order_ID."""
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Category,Region,Customer_Segment,Sales,Profit\n"
        "ORD1,2026-06-01,Tech,North,Consumer,100,20\n"
        "ORD1,2026-06-01,Office,North,Consumer,50,10\n"  # Second item of ORD1
        "ORD2,2026-06-02,Tech,South,Corporate,200,40\n"
    )
    upload_sample_csv(session_id, csv_content)

    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": session_id},
        json={}
    )
    assert res.status_code == 200
    kpis = res.json()["kpis"]
    # Total rows = 3, but distinct orders = 2
    assert kpis["total_orders"] == 2
    assert kpis["total_sales"] == 350.0
    assert kpis["average_order_value"] == 175.0  # 350 / 2

def test_date_range_filtering():
    """Filters data strictly within start_date and end_date bounds."""
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Category,Region,Customer_Segment,Sales,Profit\n"
        "ORD1,2026-05-10,Tech,North,Consumer,100,10\n"
        "ORD2,2026-06-15,Tech,North,Consumer,200,20\n"
        "ORD3,2026-07-20,Tech,North,Consumer,300,30\n"
        "ORD4,2026-08-25,Tech,North,Consumer,400,40\n"
    )
    upload_sample_csv(session_id, csv_content)

    # Filter for June and July only (2026-06-01 to 2026-07-31)
    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": session_id},
        json={"start_date": "2026-06-01", "end_date": "2026-07-31"}
    )
    assert res.status_code == 200
    data = res.json()
    assert data["kpis"]["total_orders"] == 2
    assert data["kpis"]["total_sales"] == 500.0  # 200 + 300
    assert len(data["monthly_trend"]) == 2
    assert data["monthly_trend"][0]["month_key"] == "2026-06"
    assert data["monthly_trend"][1]["month_key"] == "2026-07"

def test_multidimensional_cross_filtering():
    """Applies combined filters across Region, Category, and Customer Segment."""
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Category,Region,Customer_Segment,Sales,Profit\n"
        "ORD1,2026-05-10,Electronics,West,Consumer,1000,200\n"
        "ORD2,2026-05-11,Furniture,West,Consumer,500,50\n"
        "ORD3,2026-05-12,Electronics,East,Consumer,800,160\n"
        "ORD4,2026-05-13,Electronics,West,Corporate,1200,300\n"
    )
    upload_sample_csv(session_id, csv_content)

    # Filter: Region=West AND Category=Electronics AND Segment=Consumer -> Only ORD1
    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": session_id},
        json={
            "regions": ["West"],
            "categories": ["Electronics"],
            "customer_segments": ["Consumer"]
        }
    )
    assert res.status_code == 200
    data = res.json()
    assert data["kpis"]["total_orders"] == 1
    assert data["kpis"]["total_sales"] == 1000.0
    assert data["kpis"]["total_profit"] == 200.0

def test_empty_filter_results_handled_gracefully():
    """When a filter combination matches 0 rows, return 0s without 500 error."""
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Category,Region,Customer_Segment,Sales,Profit\n"
        "ORD1,2026-05-10,Electronics,West,Consumer,1000,200\n"
    )
    upload_sample_csv(session_id, csv_content)

    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": session_id},
        json={"regions": ["NonExistentRegion"]}
    )
    assert res.status_code == 200
    data = res.json()
    assert data["kpis"]["total_sales"] == 0.0
    assert data["kpis"]["total_profit"] == 0.0
    assert data["kpis"]["total_orders"] == 0
    assert data["kpis"]["overall_profit_margin"] == 0.0
    assert data["kpis"]["average_order_value"] == 0.0
    assert data["filter_metadata"]["filtered_rows"] == 0
    assert data["monthly_trend"] == []
    assert data["sales_by_category"] == []
    assert data["profit_by_region"] == []
    assert data["segment_performance"] == []

def test_division_by_zero_safety():
    """Handles sales = 0 or profit = 0 without ZeroDivisionError."""
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Category,Region,Customer_Segment,Sales,Profit\n"
        "ORD1,2026-05-10,Samples,North,Consumer,0,0\n"
    )
    upload_sample_csv(session_id, csv_content)

    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": session_id},
        json={}
    )
    assert res.status_code == 200
    kpis = res.json()["kpis"]
    assert kpis["total_sales"] == 0.0
    assert kpis["overall_profit_margin"] == 0.0
    assert kpis["average_order_value"] == 0.0

def test_sessions_use_the_same_shared_dataset_in_analytics():
    """Every authenticated session calculates analytics from the shared dataset."""
    session_a = create_authenticated_session()
    session_b = create_authenticated_session()

    csv_a = "Order_ID,Order_Date,Category,Region,Customer_Segment,Sales,Profit\nORD_A,2026-05-01,A_Cat,North,Consumer,100,50\n"
    csv_b = "Order_ID,Order_Date,Category,Region,Customer_Segment,Sales,Profit\nORD_B,2026-05-01,B_Cat,South,Corporate,9999,1000\n"

    upload_sample_csv(session_a, csv_a)
    upload_sample_csv(session_b, csv_b)

    res_a = client.post("/api/analytics/executive", headers={"X-Session-ID": session_a}, json={})
    res_b = client.post("/api/analytics/executive", headers={"X-Session-ID": session_b}, json={})

    assert res_a.json()["kpis"]["total_sales"] == 9999.0
    assert res_b.json()["kpis"]["total_sales"] == 9999.0

def test_actual_apnomart_dataset_executive_analytics():
    """
    Executes Executive Overview analytics against the real 1,200-record ApnoMart dataset.
    Verifies all mathematical figures against the verified ground truth.
    """
    apnomart_path = settings.OFFICIAL_DATASET_PATH
    if not apnomart_path.exists():
        pytest.skip("Actual ApnoMart dataset file not present in backend/data/uploads.")

    data_service.load_official_dataset()
    session_id = create_authenticated_session()

    res = client.post(
        "/api/analytics/executive",
        headers={"X-Session-ID": session_id},
        json={}
    )
    assert res.status_code == 200
    data = res.json()
    kpis = data["kpis"]

    # Ground truth values verified directly from apnomart-sales-data.csv:
    # Total Sales: 16,261,998.30
    assert kpis["total_sales"] == 16261998.3
    # Total Profit: 4,419,736.17
    assert kpis["total_profit"] == 4419736.17
    # Distinct Orders: 1,200
    assert kpis["total_orders"] == 1200
    # Overall Weighted Margin: 27.18%
    assert kpis["overall_profit_margin"] == 27.18
    # Average Order Value: 13,551.67
    assert kpis["average_order_value"] == 13551.67

    # Visualizations check
    assert len(data["monthly_trend"]) == 6  # May, Jun, Jul, Aug, Sep, Oct 2026
    assert data["monthly_trend"][0]["month_label"] == "May 2026"
    assert data["monthly_trend"][5]["month_label"] == "Oct 2026"

    # Category checks: 5 categories
    assert len(data["sales_by_category"]) == 5
    top_cat = data["sales_by_category"][0]
    assert top_cat["category"] == "Furniture"  # Top category by sales
    assert top_cat["sales"] == 3518270.0

    # Region checks: 5 regions
    assert len(data["profit_by_region"]) == 5
    top_region = data["profit_by_region"][0]
    assert top_region["region"] == "Central"   # Top region by profit
    assert top_region["profit"] == 943677.84

    # Segment checks: 4 segments
    assert len(data["segment_performance"]) == 4
    top_seg = data["segment_performance"][0]
    assert top_seg["segment"] == "Corporate"   # Top segment by sales
    assert top_seg["sales"] == 4311027.5
