from pathlib import Path

import pandas as pd
# pyrefly: ignore[missing-import]
import pytest
# pyrefly: ignore[missing-import]
from fastapi.testclient import TestClient

import app.main as main_module
from app.config import BASE_DIR, settings
from app.data_service import DataService, DataServiceError


def make_official_frame(row_count: int = 1200) -> pd.DataFrame:
    dates = pd.date_range("2026-05-01", periods=row_count, freq="D")
    return pd.DataFrame(
        {
            "Order_ID": [f"ORD{index:05d}" for index in range(row_count)],
            "Order_Date": dates.strftime("%Y-%m-%d"),
            "Month": dates.strftime("%Y-%m"),
            "Day_of_Week": dates.day_name(),
            "Region": ["North"] * row_count,
            "City": ["Mumbai"] * row_count,
            "Category": ["Electronics"] * row_count,
            "Product": ["Headphones"] * row_count,
            "Customer_Segment": ["Consumer"] * row_count,
            "Quantity": [1] * row_count,
            "Sales": [100.0] * row_count,
            "Discount": [5.0] * row_count,
            "Profit": [20.0] * row_count,
            "Profit_Margin": [20.0] * row_count,
            "Payment_Method": ["UPI"] * row_count,
        }
    )


def write_official_csv(path: Path, row_count: int = 1200) -> pd.DataFrame:
    path.parent.mkdir(parents=True, exist_ok=True)
    frame = make_official_frame(row_count)
    frame.to_csv(path, index=False)
    return frame


def make_data_service(tmp_path: Path, dataset_path: Path) -> DataService:
    return DataService(
        sessions_dir=tmp_path / "sessions",
        official_dataset_path=dataset_path,
    )


def test_loads_valid_official_dataset_without_creating_session_parquet(tmp_path):
    dataset_path = tmp_path / "uploads" / "apnomart-sales-data.csv"
    expected = write_official_csv(dataset_path)
    service = make_data_service(tmp_path, dataset_path)

    profile = service.load_official_dataset()
    loaded = service.get_dataset("test_session")

    assert profile.row_count == 1200
    assert profile.filename == "apnomart-sales-data.csv"
    assert service.official_dataset_available
    assert loaded is not None
    pd.testing.assert_frame_equal(loaded, expected)
    assert not (tmp_path / "sessions" / "test_session.parquet").exists()


def test_missing_official_dataset_is_unavailable_without_exposing_path(tmp_path):
    dataset_path = tmp_path / "missing" / "apnomart-sales-data.csv"
    service = make_data_service(tmp_path, dataset_path)

    with pytest.raises(DataServiceError, match="Official ApnoMart dataset file is missing"):
        service.load_official_dataset()

    assert not service.official_dataset_available
    assert service.official_dataset_error == "Official ApnoMart dataset file is missing."
    assert str(tmp_path) not in service.official_dataset_error


def test_invalid_csv_is_rejected(tmp_path):
    dataset_path = tmp_path / "invalid.csv"
    dataset_path.write_text('"unterminated,quote\nvalue', encoding="utf-8")
    service = make_data_service(tmp_path, dataset_path)

    with pytest.raises(DataServiceError, match="not a valid CSV"):
        service.load_official_dataset()

    assert not service.official_dataset_available
    assert str(tmp_path) not in service.official_dataset_error


def test_missing_required_column_is_rejected(tmp_path):
    dataset_path = tmp_path / "missing-column.csv"
    frame = make_official_frame()
    frame.drop(columns=["Payment_Method"]).to_csv(dataset_path, index=False)
    service = make_data_service(tmp_path, dataset_path)

    with pytest.raises(DataServiceError, match="missing required columns"):
        service.load_official_dataset()

    assert not service.official_dataset_available


def test_incorrect_record_count_is_rejected(tmp_path):
    dataset_path = tmp_path / "wrong-count.csv"
    write_official_csv(dataset_path, row_count=1199)
    service = make_data_service(tmp_path, dataset_path)

    with pytest.raises(DataServiceError, match="exactly 1200 records"):
        service.load_official_dataset()

    assert not service.official_dataset_available


@pytest.mark.parametrize(
    ("column", "invalid_value", "message"),
    [
        ("Region", "", "missing required values|blank required values"),
        ("Sales", "not-a-number", "invalid numeric values"),
        ("Order_Date", "not-a-date", "invalid Order_Date values"),
        ("Month", "1999-01", "inconsistent Month values"),
        ("Day_of_Week", "Invalid", "inconsistent Day_of_Week values"),
    ],
)
def test_invalid_required_values_are_rejected(
    tmp_path,
    column,
    invalid_value,
    message,
):
    dataset_path = tmp_path / f"invalid-{column}.csv"
    frame = make_official_frame()
    frame[column] = frame[column].astype(object)
    frame.loc[0, column] = invalid_value
    frame.to_csv(dataset_path, index=False)
    service = make_data_service(tmp_path, dataset_path)

    with pytest.raises(DataServiceError, match=message):
        service.load_official_dataset()

    assert not service.official_dataset_available


def test_loaded_data_is_not_mutated_by_callers_or_loader(tmp_path):
    dataset_path = tmp_path / "official.csv"
    expected = write_official_csv(dataset_path)
    original_bytes = dataset_path.read_bytes()
    service = make_data_service(tmp_path, dataset_path)

    service.load_official_dataset()
    returned = service.get_dataset("test_session")
    assert returned is not None
    returned.loc[0, "Sales"] = -1

    reloaded = service.get_dataset("another_session")
    assert reloaded is not None
    assert reloaded.loc[0, "Sales"] == expected.loc[0, "Sales"]
    pd.testing.assert_frame_equal(reloaded, expected)
    assert dataset_path.read_bytes() == original_bytes


def test_stale_session_parquet_does_not_make_an_official_dataset_available(tmp_path):
    sessions_dir = tmp_path / "sessions"
    sessions_dir.mkdir()
    (sessions_dir / "test_session.parquet").write_bytes(b"stale session cache")
    service = DataService(
        sessions_dir=sessions_dir,
        official_dataset_path=tmp_path / "missing.csv",
    )

    assert service.get_dataset("test_session") is None
    assert service.get_profile("test_session") is None
    assert not service.has_dataset("test_session")


def test_official_dataset_path_does_not_depend_on_working_directory(
    tmp_path,
    monkeypatch,
):
    dataset_path = (tmp_path / "uploads" / "apnomart-sales-data.csv").resolve()
    write_official_csv(dataset_path)
    service = make_data_service(tmp_path, dataset_path)

    assert settings.OFFICIAL_DATASET_PATH == (
        BASE_DIR / "data" / "uploads" / "apnomart-sales-data.csv"
    ).resolve()
    configured_path = settings.OFFICIAL_DATASET_PATH
    monkeypatch.chdir(tmp_path)
    assert DataService().official_dataset_path == configured_path
    assert service.load_official_dataset().row_count == 1200
    assert service.official_dataset_available


def test_startup_loads_dataset_and_readiness_reports_success(tmp_path, monkeypatch):
    dataset_path = tmp_path / "official.csv"
    write_official_csv(dataset_path)
    service = make_data_service(tmp_path, dataset_path)
    read_calls: list[str] = []
    read_tabular_file = service.read_tabular_file

    def count_reads(file_bytes: bytes, filename: str) -> pd.DataFrame:
        read_calls.append(filename)
        return read_tabular_file(file_bytes, filename)

    monkeypatch.setattr(service, "read_tabular_file", count_reads)
    monkeypatch.setattr(main_module, "data_service", service)

    with TestClient(main_module.app) as client:
        response = client.get("/ready")
        repeated_response = client.get("/ready")

    assert response.status_code == 200
    assert repeated_response.status_code == 200
    assert read_calls == ["official.csv"]
    assert response.json() == {
        "ready": True,
        "dataset_available": True,
        "message": "Official ApnoMart dataset is ready.",
    }


def test_startup_keeps_service_available_but_reports_missing_dataset(tmp_path, monkeypatch):
    service = make_data_service(
        tmp_path,
        tmp_path / "missing" / "apnomart-sales-data.csv",
    )
    monkeypatch.setattr(main_module, "data_service", service)

    with TestClient(main_module.app) as client:
        response = client.get("/ready")

    assert response.status_code == 503
    assert response.json()["detail"] == "Official ApnoMart dataset file is missing."
    assert str(tmp_path) not in response.text
