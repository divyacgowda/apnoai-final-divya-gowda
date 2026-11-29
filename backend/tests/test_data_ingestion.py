import hashlib
import io

import pandas as pd
# pyrefly: ignore[missing-import]
import pytest
# pyrefly: ignore[missing-import]
from fastapi.testclient import TestClient
# pyrefly: ignore[missing-import]
from starlette.requests import Request

from app.config import settings
from app.data_service import data_service
from app.main import app
from app.schema_detector import SchemaDetector
from app.session_manager import session_manager

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_test_sessions():
    yield
    session_manager.cleanup_expired_sessions(custom_ttl=0)


def create_authenticated_session(test_client=client) -> str:
    response = test_client.post("/api/session/create")
    assert response.status_code == 201
    return response.json()["session_id"]


def profile_csv(csv_content: str, filename: str) -> dict:
    content = csv_content.encode("utf-8")
    dataframe = data_service.read_tabular_file(content, filename)
    profile = SchemaDetector.profile_dataset(dataframe, filename, len(content))
    return profile.model_dump(mode="json")


def test_upload_authentication_errors_are_unchanged():
    files = {"file": ("sample.csv", b"ID,Value\n1,2\n", "text/csv")}
    missing = client.post("/api/data/upload", files=files)
    assert missing.status_code == 400
    assert "Missing required X-Session-ID" in missing.json()["detail"]

    forged = client.post(
        "/api/data/upload",
        headers={"X-Session-ID": "forged_session_token_12345"},
        files=files,
    )
    assert forged.status_code == 401
    assert "Invalid, unverified, or expired" in forged.json()["detail"]


@pytest.mark.parametrize(
    ("filename", "content_type", "content"),
    [
        ("sales.csv", "text/csv", b"Order_ID,Sales\nORD1,100\n"),
        (
            "sales.xlsx",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            b"not parsed as an Excel file",
        ),
    ],
)
def test_authenticated_uploads_are_forbidden_without_reading_or_writing(
    monkeypatch,
    filename,
    content_type,
    content,
):
    session_id = create_authenticated_session()
    session_file = session_manager.sessions_dir / f"{session_id}.parquet"

    def forbidden_ingest(*args, **kwargs):
        pytest.fail("A rejected upload must not call the ingestion service.")

    async def forbidden_form(self, *args, **kwargs):
        pytest.fail("A rejected upload must not parse multipart form data.")

    monkeypatch.setattr(data_service, "ingest_file", forbidden_ingest)
    monkeypatch.setattr(Request, "form", forbidden_form)
    response = client.post(
        "/api/data/upload",
        headers={"X-Session-ID": session_id},
        files={"file": (filename, content, content_type)},
    )

    assert response.status_code == 403
    assert "official ApnoMart dataset is read-only" in response.json()["detail"]
    assert not session_file.exists()


def test_profile_quality_audits_remain_available_without_public_upload():
    profile = profile_csv(
        "Order_ID,Category,Sales\n"
        "ORD1,Electronics,100\n"
        "ORD1,Electronics,100\n"
        "ORD2,,200\n"
        "ORD3,Furniture,\n",
        "quality_test.csv",
    )
    audit = profile["quality_audit"]
    assert audit["total_rows"] == 4
    assert audit["duplicate_rows"] == 1
    assert audit["total_null_cells"] == 2
    assert "Category" in audit["columns_with_nulls"]
    assert "Sales" in audit["columns_with_nulls"]


def test_profile_audit_keeps_duplicate_rows_orders_and_losses_distinct():
    profile = profile_csv(
        "Order_ID,Category,Product,Sales,Profit\n"
        "ORD1,Electronics,Mouse,50,-10\n"
        "ORD1,Electronics,Keyboard,100,20\n"
        "ORD2,Furniture,Chair,150,-10\n"
        "ORD2,Furniture,Chair,150,-10\n",
        "loss_grain.csv",
    )
    audit = profile["quality_audit"]
    assert audit["duplicate_rows"] == 1
    assert audit["duplicate_order_ids"] == 2
    assert audit["unique_order_ids"] == 2
    assert audit["negative_profit_rows"] == 3
    assert audit["loss_making_orders"] == 1


def test_schema_detector_still_recognizes_column_aliases():
    profile = profile_csv(
        "Order ID,Order Date,Revenue,Net Profit,Product Category,"
        "Customer Segment,Zone\n"
        "ORD1,2026-07-01,100,20,Electronics,Consumer,North\n"
        "ORD2,2026-07-02,200,40,Furniture,Corporate,South\n",
        "aliased_sales.csv",
    )
    mappings = profile["canonical_mappings"]
    assert mappings["Order ID"] == "order_id"
    assert mappings["Order Date"] == "order_date"
    assert mappings["Revenue"] == "sales"
    assert mappings["Net Profit"] == "profit"
    assert mappings["Product Category"] == "category"
    assert mappings["Customer Segment"] == "customer_segment"
    assert mappings["Zone"] == "region"


def test_official_profile_and_preview_are_shared_by_sessions():
    data_service.load_official_dataset()
    with TestClient(app) as test_client:
        session_a = create_authenticated_session(test_client)
        session_b = create_authenticated_session(test_client)

        profile_a = test_client.get(
            "/api/data/profile", headers={"X-Session-ID": session_a}
        )
        profile_b = test_client.get(
            "/api/data/profile", headers={"X-Session-ID": session_b}
        )
        preview_a = test_client.get(
            "/api/data/preview?limit=5", headers={"X-Session-ID": session_a}
        )
        preview_b = test_client.get(
            "/api/data/preview?limit=5", headers={"X-Session-ID": session_b}
        )

    assert profile_a.status_code == profile_b.status_code == 200
    assert profile_a.json() == profile_b.json()
    assert profile_a.json()["row_count"] == 1200
    audit = profile_a.json()["quality_audit"]
    assert audit["duplicate_rows"] == 0
    assert audit["duplicate_order_ids"] == 0
    assert audit["unique_order_ids"] == 1200
    assert audit["total_null_cells"] == 0
    assert audit["negative_profit_rows"] == 61
    assert profile_a.json()["date_range"]["min_date"] == "2026-05-01"
    assert profile_a.json()["date_range"]["max_date"] == "2026-10-28"
    assert profile_a.json()["capabilities"]["supports_executive_overview"] is True
    assert profile_a.json()["capabilities"]["supports_customer_rfm"] is False
    assert preview_a.status_code == preview_b.status_code == 200
    assert preview_a.json() == preview_b.json()
    assert preview_a.json()["total_rows"] == 1200
    assert preview_a.json()["row_count"] == 5


def test_old_session_parquet_cannot_override_official_dataset(monkeypatch):
    data_service.load_official_dataset()
    session_id = create_authenticated_session()
    session_file = session_manager.sessions_dir / f"{session_id}.parquet"
    session_file.parent.mkdir(parents=True, exist_ok=True)
    pd.DataFrame({"Order_ID": ["OLD"], "Sales": [-1]}).to_parquet(
        session_file, index=False
    )
    expected = data_service.get_dataset("another_session")
    assert expected is not None
    parquet_reads = []

    def fail_if_parquet_read(path, *args, **kwargs):
        parquet_reads.append(path)
        raise AssertionError("Session Parquet files must not be read.")

    monkeypatch.setattr(pd, "read_parquet", fail_if_parquet_read)
    loaded = data_service.get_dataset(session_id)
    profile = data_service.get_profile(session_id)

    assert loaded is not None
    pd.testing.assert_frame_equal(loaded, expected)
    assert profile is not None and profile.row_count == 1200
    assert not parquet_reads


def test_authenticated_delete_is_forbidden_and_preserves_official_csv():
    dataset_path = settings.OFFICIAL_DATASET_PATH
    original_bytes = dataset_path.read_bytes()
    original_digest = hashlib.sha256(original_bytes).hexdigest()
    session_id = create_authenticated_session()
    session_file = session_manager.sessions_dir / f"{session_id}.parquet"
    session_file.write_bytes(b"existing session cache")
    session_file_bytes = session_file.read_bytes()

    response = client.delete(
        "/api/data", headers={"X-Session-ID": session_id}
    )

    assert response.status_code == 403
    assert "official ApnoMart dataset is read-only" in response.json()["detail"]
    assert hashlib.sha256(dataset_path.read_bytes()).hexdigest() == original_digest
    assert session_file.exists()
    assert session_file.read_bytes() == session_file_bytes


def test_delete_authentication_errors_are_unchanged():
    missing = client.delete("/api/data")
    assert missing.status_code == 400
    assert "Missing required X-Session-ID" in missing.json()["detail"]

    forged = client.delete(
        "/api/data", headers={"X-Session-ID": "forged_session_token_12345"}
    )
    assert forged.status_code == 401
    assert "Invalid, unverified, or expired" in forged.json()["detail"]


def test_two_sessions_receive_same_data_and_can_run_analytics():
    data_service.load_official_dataset()
    original_bytes = settings.OFFICIAL_DATASET_PATH.read_bytes()
    original_digest = hashlib.sha256(original_bytes).hexdigest()
    with TestClient(app) as test_client:
        session_a = create_authenticated_session(test_client)
        session_b = create_authenticated_session(test_client)
        old_session_file = session_manager.sessions_dir / f"{session_b}.parquet"
        pd.DataFrame({"Order_ID": ["OLD"], "Sales": [-1]}).to_parquet(
            old_session_file, index=False
        )
        old_session_bytes = old_session_file.read_bytes()

        for session_id in (session_a, session_b):
            assert test_client.get(
                "/api/data/profile", headers={"X-Session-ID": session_id}
            ).status_code == 200
            assert test_client.get(
                "/api/data/preview?limit=3",
                headers={"X-Session-ID": session_id},
            ).status_code == 200
            analytics = test_client.post(
                "/api/analytics/executive",
                headers={"X-Session-ID": session_id},
                json={},
            )
            assert analytics.status_code == 200

        csv_upload = test_client.post(
            "/api/data/upload",
            headers={"X-Session-ID": session_a},
            files={"file": ("sample.csv", b"Order_ID,Sales\nOLD,0\n", "text/csv")},
        )
        workbook = io.BytesIO()
        pd.DataFrame({"Order_ID": ["OLD"], "Sales": [0]}).to_excel(
            workbook, index=False, engine="openpyxl"
        )
        excel_upload = test_client.post(
            "/api/data/upload",
            headers={"X-Session-ID": session_b},
            files={
                "file": (
                    "sample.xlsx",
                    workbook.getvalue(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
        delete_response = test_client.delete(
            "/api/data", headers={"X-Session-ID": session_a}
        )
        assert csv_upload.status_code == excel_upload.status_code == 403
        assert delete_response.status_code == 403

        profile_a = test_client.get(
            "/api/data/profile", headers={"X-Session-ID": session_a}
        ).json()
        profile_b = test_client.get(
            "/api/data/profile", headers={"X-Session-ID": session_b}
        ).json()
        analytics_a = test_client.post(
            "/api/analytics/executive",
            headers={"X-Session-ID": session_a},
            json={},
        ).json()
        analytics_b = test_client.post(
            "/api/analytics/executive",
            headers={"X-Session-ID": session_b},
            json={},
        ).json()

    assert profile_a == profile_b
    assert analytics_a == analytics_b
    assert not (session_manager.sessions_dir / f"{session_a}.parquet").exists()
    assert old_session_file.exists()
    assert old_session_file.read_bytes() == old_session_bytes
    assert hashlib.sha256(settings.OFFICIAL_DATASET_PATH.read_bytes()).hexdigest() == original_digest
