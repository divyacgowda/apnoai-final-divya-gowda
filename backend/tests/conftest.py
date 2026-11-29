# pyrefly: ignore[missing-import]
import pytest

from app.data_service import data_service


@pytest.fixture(autouse=True)
def restore_official_dataset_state():
    with data_service._lock:
        previous_dataset = data_service._official_dataset
        previous_profile = data_service._official_profile
        previous_error = data_service._official_dataset_error

    yield

    with data_service._lock:
        data_service._official_dataset = previous_dataset
        data_service._official_profile = previous_profile
        data_service._official_dataset_error = previous_error
