# pyrefly: ignore[missing-import]
import pytest
# pyrefly: ignore[missing-import]
from fastapi.testclient import TestClient

from app.config import settings
from app.data_service import data_service
from app.main import app
from app.session_manager import session_manager
from tests.dataset_test_helpers import install_test_csv

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_test_sessions():
    yield
    session_manager.cleanup_expired_sessions(custom_ttl=0)


def create_authenticated_session():
    res = client.post("/api/session/create")
    assert res.status_code == 201
    return res.json()["session_id"]


def upload_csv(session_id: str, csv_content: str, filename: str = "phase4.csv"):
    return install_test_csv(csv_content, filename)


def test_phase4_endpoints_require_session():
    for path in ("/api/analytics/revenue", "/api/analytics/profitability"):
        res = client.post(path, json={})
        assert res.status_code == 400

    res = client.post("/api/analytics/product-drilldown", json={"product": "Laptop"})
    assert res.status_code == 400


def test_phase4_endpoints_require_valid_session():
    headers = {"X-Session-ID": "invalid_token_999"}
    for path in ("/api/analytics/revenue", "/api/analytics/profitability"):
        res = client.post(path, headers=headers, json={})
        assert res.status_code == 401

    res = client.post(
        "/api/analytics/product-drilldown",
        headers=headers,
        json={"product": "Laptop"},
    )
    assert res.status_code == 401


def test_revenue_weighted_calculations_filters_and_weekly_aggregation():
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Region,Category,Product,Customer_Segment,"
        "Payment_Method,Quantity,Sales,Discount,Profit\n"
        "ORD1,2026-05-04,North,Tech,Laptop,Consumer,Credit Card,2,100,10,10\n"
        "ORD2,2026-05-11,South,Office,Pen,Corporate,Cash,10,10,5,5\n"
        "ORD3,2026-05-18,North,Tech,Monitor,Consumer,Credit Card,1,300,20,-30\n"
    )
    upload_csv(session_id, csv_content)

    res = client.post(
        "/api/analytics/revenue",
        headers={"X-Session-ID": session_id},
        json={"regions": ["North"]},
    )
    assert res.status_code == 200
    data = res.json()

    assert data["kpis"]["total_sales"] == 400.0
    assert data["kpis"]["total_profit"] == -20.0
    assert data["kpis"]["total_orders"] == 2
    assert data["kpis"]["total_quantity"] == 3.0
    assert data["kpis"]["average_order_value"] == 200.0
    assert data["kpis"]["overall_profit_margin"] == -5.0

    assert sum(point["sales"] for point in data["monthly_trend"]) == 400.0
    assert sum(point["sales"] for point in data["weekly_trend"]) == 400.0
    assert len(data["top_products"]) <= 10
    assert data["top_products"][0]["product"] == "Monitor"

    assert sum(point["sales"] for point in data["category_contribution"]) == 400.0
    assert sum(point["sales_contribution_pct"] for point in data["category_contribution"]) == 100.0
    assert sum(point["sales"] for point in data["payment_performance"]) == 400.0


def test_profitability_distinguishes_rows_from_aggregated_orders():
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Region,Category,Product,Customer_Segment,"
        "Payment_Method,Quantity,Sales,Discount,Profit\n"
        "ORD1,2026-06-01,North,Tech,Laptop,Consumer,Credit Card,1,100,10,50\n"
        "ORD1,2026-06-01,North,Tech,Laptop,Consumer,Credit Card,1,50,30,-100\n"
        "ORD2,2026-06-02,South,Office,Pen,Corporate,Cash,5,100,0,20\n"
    )
    upload_csv(session_id, csv_content)

    res = client.post(
        "/api/analytics/profitability",
        headers={"X-Session-ID": session_id},
        json={},
    )
    assert res.status_code == 200
    data = res.json()

    assert data["kpis"]["total_sales"] == 250.0
    assert data["kpis"]["total_profit"] == -30.0
    assert data["kpis"]["overall_profit_margin"] == -12.0
    assert data["kpis"]["loss_making_row_count"] == 1
    assert data["kpis"]["loss_making_order_count"] == 1
    assert data["kpis"]["profitable_order_count"] == 1

    assert len(data["loss_making_orders"]) == 1
    assert data["loss_making_orders"][0]["order_id"] == "ORD1"
    assert data["loss_making_orders"][0]["sales"] == 150.0
    assert data["loss_making_orders"][0]["profit"] == -50.0

    laptop = next(point for point in data["profit_by_product"] if point["product"] == "Laptop")
    assert laptop["orders"] == 1
    assert laptop["sales"] == 150.0
    assert laptop["profit"] == -50.0
    assert laptop["negative_profit_transaction_rows"] == 1

    assert "do not establish" in data["discount_association_note"]


def test_profitability_counts_negative_transaction_rows_per_product_after_filters():
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Region,Category,Product,Customer_Segment,"
        "Payment_Method,Quantity,Sales,Discount,Profit\n"
        "ORD1,2026-06-01,North,Tech,Laptop,Consumer,Credit Card,1,100,0,40\n"
        "ORD2,2026-06-02,North,Tech,Laptop,Consumer,Credit Card,1,100,0,-10\n"
        "ORD3,2026-06-03,North,Tech,Laptop,Consumer,Credit Card,1,100,0,-5\n"
        "ORD4,2026-06-04,South,Office,Pen,Corporate,Cash,1,100,0,-20\n"
        "ORD5,2026-06-05,South,Office,Pen,Corporate,Cash,1,100,0,-10\n"
        "ORD6,2026-06-06,North,Office,Notebook,Consumer,Cash,1,100,0,5\n"
    )
    upload_csv(session_id, csv_content)

    headers = {"X-Session-ID": session_id}
    all_products_res = client.post(
        "/api/analytics/profitability",
        headers=headers,
        json={},
    )
    assert all_products_res.status_code == 200
    all_products = all_products_res.json()

    transaction_counts = {
        point["product"]: point["negative_profit_transaction_rows"]
        for point in all_products["profit_by_product"]
    }
    assert transaction_counts == {"Laptop": 2, "Pen": 2, "Notebook": 0}
    assert [point["product"] for point in all_products["loss_making_products"]] == ["Pen"]

    north_res = client.post(
        "/api/analytics/profitability",
        headers=headers,
        json={"regions": ["North"]},
    )
    assert north_res.status_code == 200
    north_data = north_res.json()
    assert {
        point["product"]: point["negative_profit_transaction_rows"]
        for point in north_data["profit_by_product"]
    } == {"Laptop": 2, "Notebook": 0}
    assert north_data["loss_making_products"] == []

    notebook_res = client.post(
        "/api/analytics/profitability",
        headers=headers,
        json={"products": ["Notebook"]},
    )
    assert notebook_res.status_code == 200
    notebook_data = notebook_res.json()
    assert notebook_data["profit_by_product"][0]["negative_profit_transaction_rows"] == 0


def test_product_drilldown_uses_global_filters():
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Region,Category,Product,Customer_Segment,"
        "Payment_Method,Quantity,Sales,Discount,Profit\n"
        "ORD1,2026-07-01,North,Tech,Laptop,Consumer,Credit Card,2,100,10,20\n"
        "ORD2,2026-07-02,South,Tech,Laptop,Corporate,Cash,1,200,15,40\n"
        "ORD3,2026-07-03,North,Office,Pen,Consumer,Credit Card,5,50,5,10\n"
    )
    upload_csv(session_id, csv_content)

    res = client.post(
        "/api/analytics/product-drilldown",
        headers={"X-Session-ID": session_id},
        json={"product": "Laptop", "regions": ["North"]},
    )
    assert res.status_code == 200
    data = res.json()

    assert data["product"] == "Laptop"
    assert data["kpis"]["total_sales"] == 100.0
    assert data["kpis"]["total_profit"] == 20.0
    assert data["kpis"]["total_orders"] == 1
    assert data["kpis"]["total_quantity"] == 2.0
    assert data["kpis"]["overall_profit_margin"] == 20.0
    assert data["filter_metadata"]["filtered_rows"] == 1


def test_missing_optional_columns_and_empty_filters_return_safe_response():
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Region,Sales,Profit\n"
        "ORD1,2026-08-01,North,100,20\n"
    )
    upload_csv(session_id, csv_content)

    revenue_res = client.post(
        "/api/analytics/revenue",
        headers={"X-Session-ID": session_id},
        json={},
    )
    assert revenue_res.status_code == 200
    revenue = revenue_res.json()
    assert revenue["kpis"]["total_sales"] == 100.0
    assert revenue["top_products"] == []
    assert revenue["category_contribution"] == []
    assert revenue["payment_performance"] == []
    assert revenue["quantity_revenue"] == []

    profitability_res = client.post(
        "/api/analytics/profitability",
        headers={"X-Session-ID": session_id},
        json={"regions": ["Nonexistent"]},
    )
    assert profitability_res.status_code == 200
    profitability = profitability_res.json()
    assert profitability["kpis"]["total_sales"] == 0.0
    assert profitability["kpis"]["loss_making_order_count"] == 0
    assert profitability["profit_margin_by_category"] == []
    assert profitability["loss_making_orders"] == []


def test_apnomart_phase4_ground_truth_remains_unchanged():
    dataset = settings.OFFICIAL_DATASET_PATH
    if not dataset.exists():
        pytest.skip("ApnoMart dataset not present")

    data_service.load_official_dataset()
    session_id = create_authenticated_session()

    revenue_res = client.post(
        "/api/analytics/revenue",
        headers={"X-Session-ID": session_id},
        json={},
    )
    assert revenue_res.status_code == 200
    kpis = revenue_res.json()["kpis"]
    assert kpis["total_sales"] == 16261998.30
    assert kpis["total_profit"] == 4419736.17
    assert kpis["total_orders"] == 1200
    assert kpis["overall_profit_margin"] == 27.18
    assert kpis["average_order_value"] == 13551.67

    profitability_res = client.post(
        "/api/analytics/profitability",
        headers={"X-Session-ID": session_id},
        json={},
    )
    assert profitability_res.status_code == 200
    profit_kpis = profitability_res.json()["kpis"]
    assert profit_kpis["loss_making_row_count"] == 61
    assert profit_kpis["loss_making_order_count"] == 61
    product_points = profitability_res.json()["profit_by_product"]
    assert sum(point["negative_profit_transaction_rows"] for point in product_points) == 61
    assert profitability_res.json()["loss_making_products"] == []
