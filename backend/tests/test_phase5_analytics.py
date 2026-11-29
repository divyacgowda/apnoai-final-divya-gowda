from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.data_service import data_service
from app.schema_detector import SchemaDetector
from app.session_manager import session_manager
from tests.dataset_test_helpers import clear_test_dataset, install_test_csv

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_test_sessions():
    yield
    session_manager.cleanup_expired_sessions(custom_ttl=0)


def create_authenticated_session():
    response = client.post("/api/session/create")
    assert response.status_code == 201
    return response.json()["session_id"]


def upload_csv(session_id: str, csv_content: str, filename: str = "phase5.csv"):
    return install_test_csv(csv_content, filename)


def test_phase5_endpoints_require_session_and_uploaded_dataset():
    clear_test_dataset()
    paths = (
        "/api/analytics/customer-intelligence",
        "/api/analytics/regional-performance",
    )
    for path in paths:
        assert client.post(path, json={}).status_code == 400
        assert client.post(
            path, headers={"X-Session-ID": "invalid_token_999"}, json={}
        ).status_code == 401

    session_id = create_authenticated_session()
    headers = {"X-Session-ID": session_id}
    for path in paths:
        assert client.post(path, headers=headers, json={}).status_code == 404


def test_customer_intelligence_uses_dynamic_segments_and_distinct_orders():
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Day_of_Week,Region,City,Category,Product,"
        "Customer_Segment,Payment_Method,Sales,Profit\n"
        "ORD1,2026-05-04,Monday,North,Bengaluru,Electronics,Phone,Consumer,Cash,100,10\n"
        "ORD1,2026-05-04,Monday,North,Bengaluru,Office Supplies,Pen,Consumer,Cash,50,5\n"
        "ORD2,2026-05-05,Tuesday,South,Mumbai,Electronics,Phone,Home Office,UPI,200,-20\n"
        "ORD3,2026-05-05,Tuesday,South,Mumbai,Electronics,Phone,Home Office,UPI,100,30\n"
    )
    upload_csv(session_id, csv_content)

    response = client.post(
        "/api/analytics/customer-intelligence",
        headers={"X-Session-ID": session_id},
        json={},
    )
    assert response.status_code == 200
    data = response.json()

    segments = {point["segment"]: point for point in data["segment_performance"]}
    assert set(segments) == {"Consumer", "Home Office"}
    assert segments["Consumer"]["sales"] == 150.0
    assert segments["Consumer"]["profit"] == 15.0
    assert segments["Consumer"]["profit_margin"] == 10.0
    assert segments["Consumer"]["orders"] == 1
    assert segments["Home Office"]["sales"] == 300.0
    assert segments["Home Office"]["profit_margin"] == 3.33
    assert segments["Home Office"]["orders"] == 2
    assert sum(point["orders"] for point in segments.values()) == 3

    consumer_categories = [
        point for point in data["segment_category_performance"]
        if point["segment"] == "Consumer"
    ]
    assert len(consumer_categories) == 2
    assert {point["orders"] for point in consumer_categories} == {1}

    home_office_payment = next(
        point for point in data["segment_payment_preferences"]
        if point["segment"] == "Home Office"
    )
    assert home_office_payment["payment_method"] == "UPI"
    assert home_office_payment["orders"] == 2
    assert home_office_payment["order_share_pct"] == 100.0

    weekdays = data["weekday_purchasing"]
    assert [(point["segment"], point["day_of_week"]) for point in weekdays] == [
        ("Consumer", "Monday"),
        ("Home Office", "Tuesday"),
    ]
    assert sum(point["orders"] for point in weekdays) == 3

    assert {
        (point["segment"], point["product"])
        for point in data["segment_product_performance"]
    } == {
        ("Consumer", "Phone"),
        ("Consumer", "Pen"),
        ("Home Office", "Phone"),
    }


def test_regional_performance_ranks_and_filters_uploaded_rows():
    session_id = create_authenticated_session()
    csv_content = (
        "Order_ID,Order_Date,Day_of_Week,Region,City,Category,Product,"
        "Customer_Segment,Payment_Method,Sales,Profit\n"
        "ORD1,2026-05-04,Monday,North,Bengaluru,Electronics,Phone,Consumer,Cash,100,10\n"
        "ORD1,2026-05-04,Monday,North,Bengaluru,Office Supplies,Pen,Consumer,Cash,50,5\n"
        "ORD2,2026-05-05,Tuesday,South,Mumbai,Electronics,Phone,Home Office,UPI,200,-20\n"
        "ORD3,2026-05-05,Tuesday,South,Mumbai,Electronics,Phone,Home Office,UPI,100,30\n"
    )
    upload_csv(session_id, csv_content)
    headers = {"X-Session-ID": session_id}

    response = client.post(
        "/api/analytics/regional-performance",
        headers=headers,
        json={},
    )
    assert response.status_code == 200
    data = response.json()
    regions = {point["region"]: point for point in data["region_performance"]}
    assert regions["North"]["sales"] == 150.0
    assert regions["North"]["profit"] == 15.0
    assert regions["North"]["profit_margin"] == 10.0
    assert regions["North"]["orders"] == 1
    assert regions["North"]["revenue_contribution_pct"] == 33.33
    assert regions["South"]["orders"] == 2

    assert [point["city"] for point in data["city_sales_ranking"]] == ["Mumbai", "Bengaluru"]
    assert [point["city"] for point in data["city_profitability_ranking"]] == ["Bengaluru", "Mumbai"]
    assert len(data["region_category_performance"]) == 3

    filtered = client.post(
        "/api/analytics/regional-performance",
        headers=headers,
        json={
            "start_date": "2026-05-05",
            "end_date": "2026-05-05",
            "regions": ["South"],
            "categories": ["Electronics"],
            "customer_segments": ["Home Office"],
            "payment_methods": ["UPI"],
            "products": ["Phone"],
        },
    )
    assert filtered.status_code == 200
    filtered_data = filtered.json()
    assert filtered_data["filter_metadata"]["filtered_rows"] == 2
    assert filtered_data["region_performance"][0]["orders"] == 2
    assert filtered_data["region_performance"][0]["sales"] == 300.0
    assert {point["city"] for point in filtered_data["city_sales_ranking"]} == {"Mumbai"}

    filter_payload = {
        "start_date": "2026-05-05",
        "end_date": "2026-05-05",
        "regions": ["South"],
        "categories": ["Electronics"],
        "customer_segments": ["Home Office"],
        "payment_methods": ["UPI"],
        "products": ["Phone"],
    }
    for path in (
        "/api/analytics/executive",
        "/api/analytics/revenue",
        "/api/analytics/profitability",
        "/api/analytics/customer-intelligence",
        "/api/analytics/regional-performance",
    ):
        filtered_response = client.post(path, headers=headers, json=filter_payload)
        assert filtered_response.status_code == 200
        assert filtered_response.json()["filter_metadata"]["filtered_rows"] == 2

    drilldown = client.post(
        "/api/analytics/product-drilldown",
        headers=headers,
        json={"product": "Phone", **filter_payload},
    )
    assert drilldown.status_code == 200
    assert drilldown.json()["kpis"]["total_sales"] == 300.0
    assert drilldown.json()["kpis"]["total_orders"] == 2


def test_customer_and_regional_endpoints_return_capability_messages_for_missing_dimensions():
    session_id = create_authenticated_session()
    upload_csv(
        session_id,
        "Sales,Profit\n100,20\n",
    )
    headers = {"X-Session-ID": session_id}

    customer = client.post(
        "/api/analytics/customer-intelligence",
        headers=headers,
        json={},
    )
    regional = client.post(
        "/api/analytics/regional-performance",
        headers=headers,
        json={},
    )
    assert customer.status_code == regional.status_code == 200
    customer_data = customer.json()
    regional_data = regional.json()
    assert customer_data["segment_performance"] == []
    assert customer_data["weekday_purchasing"] == []
    assert any("Customer Segment" in message for message in customer_data["capability_messages"])
    assert any("Order_ID" in message for message in customer_data["capability_messages"])
    assert regional_data["region_performance"] == []
    assert regional_data["city_sales_ranking"] == []
    assert any("Region" in message for message in regional_data["capability_messages"])
    assert any("City" in message for message in regional_data["capability_messages"])
    assert any("without a map" in message for message in regional_data["capability_messages"])


def test_order_counts_are_not_inferred_from_rows_when_order_id_is_missing():
    session_id = create_authenticated_session()
    csv_content = (
        "Order_Date,Day_of_Week,Region,City,Category,Product,Customer_Segment,"
        "Payment_Method,Sales,Profit\n"
        "2026-05-04,Monday,North,Bengaluru,Electronics,Phone,Consumer,Cash,100,-10\n"
        "2026-05-05,Tuesday,North,Bengaluru,Electronics,Phone,Consumer,Cash,50,5\n"
    )
    upload_csv(session_id, csv_content)
    headers = {"X-Session-ID": session_id}

    executive = client.post("/api/analytics/executive", headers=headers, json={}).json()
    revenue = client.post("/api/analytics/revenue", headers=headers, json={}).json()
    profitability = client.post("/api/analytics/profitability", headers=headers, json={}).json()
    customer = client.post("/api/analytics/customer-intelligence", headers=headers, json={}).json()
    regional = client.post("/api/analytics/regional-performance", headers=headers, json={}).json()

    assert executive["kpis"]["total_orders"] is None
    assert executive["kpis"]["average_order_value"] is None
    assert executive["segment_performance"][0]["orders"] is None
    assert revenue["kpis"]["total_orders"] is None
    assert revenue["kpis"]["average_order_value"] is None
    assert revenue["top_products"][0]["orders"] is None
    assert profitability["kpis"]["loss_making_order_count"] is None
    assert profitability["profit_by_product"][0]["orders"] is None
    assert customer["segment_performance"][0]["orders"] is None
    assert regional["region_performance"][0]["orders"] is None


def test_actual_apnomart_dataset_drives_dynamic_phase5_dimensions():
    dataset_path = Path(__file__).resolve().parents[1] / "data" / "uploads" / "apnomart-sales-data.csv"
    if not dataset_path.exists():
        pytest.skip("ApnoMart dataset not present")

    dataset = pd.read_csv(dataset_path)
    data_service.load_official_dataset()
    session_id = create_authenticated_session()
    headers = {"X-Session-ID": session_id}

    customer_response = client.post(
        "/api/analytics/customer-intelligence", headers=headers, json={}
    )
    regional_response = client.post(
        "/api/analytics/regional-performance", headers=headers, json={}
    )
    assert customer_response.status_code == regional_response.status_code == 200
    customer_data = customer_response.json()
    regional_data = regional_response.json()

    assert {
        point["segment"] for point in customer_data["segment_performance"]
    } == set(dataset["Customer_Segment"].dropna().unique())
    assert customer_data["filter_metadata"]["available_segments"] == sorted(
        dataset["Customer_Segment"].dropna().unique().tolist()
    )
    assert len(regional_data["region_performance"]) == dataset["Region"].nunique()
    assert len(regional_data["city_sales_ranking"]) == dataset["City"].nunique()
    assert any("Customer_ID" in message for message in customer_data["capability_messages"])
    assert any("without a map" in message for message in regional_data["capability_messages"])
    assert round(sum(point["sales"] for point in customer_data["segment_performance"]), 2) == round(
        dataset["Sales"].sum(), 2
    )
    assert round(sum(point["sales"] for point in regional_data["region_performance"]), 2) == round(
        dataset["Sales"].sum(), 2
    )
    assert round(
        sum(point["orders"] for point in customer_data["segment_performance"]), 2
    ) == dataset["Order_ID"].nunique()


def test_day_of_week_column_is_recognized_by_schema_detection():
    assert SchemaDetector.match_canonical_column("Day_of_Week") == ("day_of_week", False)
