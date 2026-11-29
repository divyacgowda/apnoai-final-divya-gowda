from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.analytics_service import ExecutiveAnalyticsService
from app.main import app
from app.data_service import data_service
from app.session_manager import session_manager
from tests.dataset_test_helpers import clear_test_dataset, install_test_csv

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_test_sessions():
    yield
    session_manager.cleanup_expired_sessions(custom_ttl=0)


def create_session() -> str:
    response = client.post("/api/session/create")
    assert response.status_code == 201
    return response.json()["session_id"]


def upload_csv(session_id: str, csv_content: str):
    return install_test_csv(csv_content, "phase6.csv")


def get_insights(session_id: str, filters: dict | None = None):
    return client.post(
        "/api/analytics/ai-insights",
        headers={"X-Session-ID": session_id},
        json=filters or {},
    )


def test_ai_insights_endpoint_authenticates_and_requires_a_session_dataset():
    clear_test_dataset()
    assert get_insights("").status_code == 400
    assert client.post(
        "/api/analytics/ai-insights",
        headers={"X-Session-ID": "invalid_token_999"},
        json={},
    ).status_code == 401

    session_id = create_session()
    response = get_insights(session_id)
    assert response.status_code == 404


def test_summary_applies_all_shared_filters_and_uses_distinct_orders_and_weighted_margin():
    session_id = create_session()
    csv_content = (
        "Order_ID,Order_Date,Region,Category,Product,Customer_Segment,"
        "Payment_Method,Sales,Profit,Discount\n"
        "ORD1,2026-06-01,North,Tech,P1,Consumer,Cash,100,10,5\n"
        "ORD1,2026-06-01,North,Tech,P1,Consumer,Cash,10,5,5\n"
        "ORD2,2026-06-02,North,Tech,P1,Consumer,Cash,10,5,10\n"
        "ORD3,2026-06-03,South,Tech,P1,Consumer,Cash,500,200,10\n"
        "ORD4,2026-06-04,North,Office,P2,Consumer,Cash,300,100,10\n"
        "ORD5,2026-06-05,North,Tech,P1,Corporate,Cash,400,100,10\n"
        "ORD6,2026-06-06,North,Tech,P1,Consumer,Card,200,50,10\n"
    )
    upload_csv(session_id, csv_content)

    response = get_insights(
        session_id,
        {
            "start_date": "2026-06-01",
            "end_date": "2026-06-10",
            "regions": ["North"],
            "categories": ["Tech"],
            "customer_segments": ["Consumer"],
            "payment_methods": ["Cash"],
            "products": ["P1"],
        },
    )
    assert response.status_code == 200
    summary = response.json()["executive_summary"]
    metrics = {item["name"]: item for item in summary["evidence"]["metrics"]}

    assert metrics["total_sales"]["value"] == 120.0
    assert metrics["total_profit"]["value"] == 20.0
    assert metrics["distinct_orders"]["value"] == 2
    assert metrics["weighted_profit_margin"]["value"] == 16.67
    assert metrics["weighted_profit_margin"]["denominator"] == 120.0
    assert metrics["average_order_value"]["value"] == 60.0
    assert summary["evidence"]["sample_size"] == 3
    assert summary["evidence"]["sample_unit"] == "transaction rows"
    assert response.json()["filter_metadata"]["filtered_rows"] == 3


@pytest.mark.parametrize(
    ("filters", "message"),
    [
        ({"start_date": "not-a-date"}, "start_date must be a valid ISO date"),
        (
            {"start_date": "2026-07-01", "end_date": "2026-06-01"},
            "start_date must be on or before end_date",
        ),
    ],
)
def test_ai_insights_rejects_invalid_date_filters(filters, message):
    session_id = create_session()
    upload_csv(
        session_id,
        "Order_ID,Order_Date,Sales,Profit\nORD1,2026-06-01,100,10\n",
    )

    response = get_insights(session_id, filters)
    assert response.status_code == 422
    assert message in response.json()["detail"]


def test_order_anomalies_aggregate_rows_before_iqr_detection():
    session_id = create_session()
    rows = [
        "Order_ID,Order_Date,Product,Category,Region,Customer_Segment,"
        "Payment_Method,Sales,Profit,Discount"
    ]
    rows.extend([
        "ORD0,2026-06-01,P1,Tech,North,Consumer,Cash,50,10,0",
        "ORD0,2026-06-01,P1,Tech,North,Consumer,Cash,50,10,0",
    ])
    for index in range(1, 20):
        rows.append(
            f"ORD{index},2026-06-01,P1,Tech,North,Consumer,Cash,"
            f"{100 + index}, {20 + index},0"
        )
    rows.append("OUTLIER,2026-06-01,P1,Tech,North,Consumer,Cash,1000,1000,0")
    upload_csv(session_id, "\n".join(rows))

    response = get_insights(session_id)
    assert response.status_code == 200
    anomalies = response.json()["anomaly_detection"]
    sales_anomaly = next(item for item in anomalies if item["id"] == "anomaly.order_sales")
    assert sales_anomaly["evidence"]["sample_size"] == 21
    assert sales_anomaly["evidence"]["sample_unit"] == "distinct orders"
    assert [item["order_id"] for item in sales_anomaly["anomaly_candidates"]] == ["OUTLIER"]
    assert sales_anomaly["anomaly_candidates"][0]["value"] == 1000.0
    assert "not confirmed errors or fraud" in sales_anomaly["evidence"]["limitations"][0]


def test_iqr_detection_handles_small_samples_and_zero_iqr():
    small = pd.DataFrame({
        "Order_ID": [f"S{i}" for i in range(19)],
        "Sales": list(range(100, 119)),
        "Profit": list(range(10, 29)),
    })
    small_result = ExecutiveAnalyticsService.compute_ai_insights(small)
    assert small_result.anomaly_detection == []
    assert any("requires at least 20 distinct orders" in message
               for message in small_result.capability_messages)

    constant = pd.DataFrame({
        "Order_ID": [f"C{i}" for i in range(20)],
        "Sales": [100] * 20,
        "Profit": [10] * 20,
    })
    constant_result = ExecutiveAnalyticsService.compute_ai_insights(constant)
    assert len(constant_result.anomaly_detection) == 2
    assert all(not item.anomaly_candidates for item in constant_result.anomaly_detection)
    sales_anomaly = next(
        item for item in constant_result.anomaly_detection
        if item.id == "anomaly.order_sales"
    )
    metrics = {item.name: item.value for item in sales_anomaly.evidence.metrics}
    assert metrics["iqr"] == 0.0
    assert metrics["candidate_count"] == 0


def test_discount_buckets_and_spearman_are_evidence_backed_and_non_causal():
    session_id = create_session()
    rows = [
        "Order_ID,Order_Date,Sales,Profit,Discount",
    ]
    rows.extend(
        f"D{i},2026-06-{(i % 28) + 1:02d},100,{i + 1},{i}"
        for i in range(25)
    )
    upload_csv(session_id, "\n".join(rows))

    response = get_insights(session_id)
    assert response.status_code == 200
    insights = response.json()["discount_analysis"]
    bucket = next(item for item in insights if item["id"] == "discount.bucket.0%")
    bucket_metrics = {item["name"]: item for item in bucket["evidence"]["metrics"]}
    assert bucket_metrics["sales"]["value"] == 100.0
    assert bucket_metrics["weighted_profit_margin"]["value"] == 1.0
    assert bucket_metrics["weighted_profit_margin"]["denominator"] == 100.0

    correlation = next(
        item for item in insights
        if item["id"] == "discount.spearman.profit"
    )
    correlation_metrics = {
        item["name"]: item["value"] for item in correlation["evidence"]["metrics"]
    }
    assert correlation_metrics["spearman_rho"] == 1.0
    assert correlation["evidence"]["sample_size"] == 25
    assert any(
        "does not establish causation" in limitation
        for limitation in correlation["evidence"]["limitations"]
    )


def test_negative_transaction_rows_are_not_confused_with_aggregate_losses():
    frame = pd.DataFrame({
        "Order_ID": ["L1", "L2", "S1", "S2"],
        "Product": ["Loss", "Loss", "Safe", "Safe"],
        "Sales": [100, 100, 100, 100],
        "Profit": [-10, -5, 50, -10],
    })
    result = ExecutiveAnalyticsService.compute_ai_insights(frame)

    aggregate_losses = [
        item for item in result.opportunities_and_risks
        if item.title.startswith("Negative aggregate profit: Product")
    ]
    assert len(aggregate_losses) == 1
    assert aggregate_losses[0].evidence.supporting_dimensions == {"Product": "Loss"}
    loss_metrics = {item.name: item.value for item in aggregate_losses[0].evidence.metrics}
    assert loss_metrics["aggregate_profit"] == -15.0

    safe_row_risk = next(
        item for item in result.opportunities_and_risks
        if item.title == "Negative-profit transaction rows: Product Safe"
    )
    safe_metrics = {item.name: item.value for item in safe_row_risk.evidence.metrics}
    assert safe_metrics["negative_profit_transaction_rows"] == 1
    assert safe_metrics["aggregate_profit"] == 40.0


def test_recommendations_require_observed_rules_and_reference_evidence():
    rows = []
    for index in range(20):
        rows.append({
            "Order_ID": f"L{index}",
            "Product": "Loss",
            "Category": "Tech",
            "Region": "North",
            "Customer_Segment": "Consumer",
            "Sales": 100.0,
            "Profit": -5.0,
        })
        rows.append({
            "Order_ID": f"H{index}",
            "Product": "Healthy",
            "Category": "Tech",
            "Region": "South",
            "Customer_Segment": "Corporate",
            "Sales": 100.0,
            "Profit": 50.0,
        })
    result = ExecutiveAnalyticsService.compute_ai_insights(pd.DataFrame(rows))

    negative_profit_recommendation = next(
        item for item in result.recommendations
        if item.priority_rule.startswith("Aggregate Profit < 0")
    )
    assert negative_profit_recommendation.priority == "high"
    assert negative_profit_recommendation.supporting_insight_ids
    risk_ids = {item.id for item in result.opportunities_and_risks}
    assert set(negative_profit_recommendation.supporting_insight_ids) <= risk_ids
    assert "projected recovery" in negative_profit_recommendation.explanation
    assert all(
        recommendation.evidence.metrics
        and recommendation.evidence.sample_size >= 20
        for recommendation in result.recommendations
    )


def test_discount_association_is_skipped_when_variation_is_insufficient():
    frame = pd.DataFrame({
        "Order_ID": [f"O{i}" for i in range(20)],
        "Sales": [100] * 20,
        "Profit": list(range(20)),
        "Discount": [5] * 20,
    })
    result = ExecutiveAnalyticsService.compute_ai_insights(frame)

    assert not any(
        item.id.startswith("discount.spearman")
        for item in result.discount_analysis
    )
    assert any(
        "insufficient variation" in message
        for message in result.capability_messages
    )


def test_missing_dimensions_and_empty_filter_results_return_capabilities_safely():
    session_id = create_session()
    upload_csv(
        session_id,
        "Order_ID,Sales,Profit\nORD1,100,10\n",
    )

    missing = get_insights(session_id)
    assert missing.status_code == 200
    missing_data = missing.json()
    assert missing_data["executive_summary"]["evidence"]["metrics"][0]["value"] == 100.0
    assert missing_data["key_discoveries"] == []
    assert missing_data["revenue_profit_trends"] == []
    assert any("Product analytics are unavailable" in message
               for message in missing_data["capability_messages"])
    assert any("Order_Date was not detected" in message
               for message in missing_data["capability_messages"])

    empty_session = create_session()
    upload_csv(
        empty_session,
        "Order_ID,Product,Sales,Profit\nORD1,P1,100,10\n",
    )
    empty = get_insights(empty_session, {"products": ["missing"]})
    assert empty.status_code == 200
    empty_data = empty.json()
    assert empty_data["filter_metadata"]["filtered_rows"] == 0
    assert any("No records matched" in message for message in empty_data["capability_messages"])
    summary_metrics = {
        item["name"]: item["value"]
        for item in empty_data["executive_summary"]["evidence"]["metrics"]
    }
    assert summary_metrics["total_sales"] == 0.0
    assert summary_metrics["distinct_orders"] == 0
    assert empty_data["anomaly_detection"] == []


def test_ai_insights_uses_the_same_dataset_for_each_session():
    session_a = create_session()
    session_b = create_session()
    upload_csv(session_a, "Order_ID,Sales,Profit\nA1,100,10\n")
    upload_csv(session_b, "Order_ID,Sales,Profit\nB1,999,99\n")

    response_a = get_insights(session_a)
    response_b = get_insights(session_b)
    assert response_a.status_code == response_b.status_code == 200
    metrics_a = {
        item["name"]: item["value"]
        for item in response_a.json()["executive_summary"]["evidence"]["metrics"]
    }
    metrics_b = {
        item["name"]: item["value"]
        for item in response_b.json()["executive_summary"]["evidence"]["metrics"]
    }
    assert metrics_a["total_sales"] == 999.0
    assert metrics_b["total_sales"] == 999.0


def test_actual_apnomart_dataset_drives_phase6_insights():
    dataset = (
        Path(__file__).resolve().parents[1]
        / "data"
        / "uploads"
        / "apnomart-sales-data.csv"
    )
    if not dataset.exists():
        pytest.skip("ApnoMart dataset not present")

    data_service.load_official_dataset()
    session_id = create_session()

    response = get_insights(session_id)
    assert response.status_code == 200
    data = response.json()
    summary = {
        metric["name"]: metric["value"]
        for metric in data["executive_summary"]["evidence"]["metrics"]
    }
    assert summary["total_sales"] == 16261998.3
    assert summary["total_profit"] == 4419736.17
    assert summary["distinct_orders"] == 1200
    assert summary["weighted_profit_margin"] == 27.18
    assert summary["average_order_value"] == 13551.67
    assert summary["negative_profit_transaction_rows"] == 61
    assert summary["loss_making_orders"] == 61
    assert data["filter_metadata"]["filtered_rows"] == 1200

    product_sales = next(
        item for item in data["key_discoveries"]
        if item["id"] == "discovery.product.sales.leader"
    )
    assert product_sales["evidence"]["supporting_dimensions"]["Product"] == "Bookshelf"
    assert not any(
        item["title"].startswith("Negative aggregate profit: Product")
        for item in data["opportunities_and_risks"]
    )
    october = next(
        item for item in data["revenue_profit_trends"]
        if item["id"] == "trend.month.2026-10"
    )
    assert "2026-10" in october["evidence"]["date_scope"]["partial_months"]
    assert not any(
        metric["name"] == "sales_change_pct"
        for metric in october["evidence"]["metrics"]
    )
    june = next(
        item for item in data["revenue_profit_trends"]
        if item["id"] == "trend.month.2026-06"
    )
    assert any(
        metric["name"] == "sales_change_pct"
        for metric in june["evidence"]["metrics"]
    )
