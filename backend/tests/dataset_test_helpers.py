from io import StringIO

import pandas as pd

from app.data_service import data_service
from app.schema_detector import DatasetProfile, SchemaDetector


def install_test_dataset(
    dataframe: pd.DataFrame,
    filename: str = "test-dataset.csv",
) -> DatasetProfile:
    """Installs synthetic data in the shared service without using public upload APIs."""
    file_size = len(dataframe.to_csv(index=False).encode("utf-8"))
    profile = SchemaDetector.profile_dataset(dataframe, filename, file_size)
    with data_service._lock:
        data_service._official_dataset = dataframe.copy(deep=True)
        data_service._official_profile = profile
        data_service._official_dataset_error = None
    return profile


def install_test_csv(
    csv_content: str,
    filename: str = "test-dataset.csv",
) -> DatasetProfile:
    dataframe = pd.read_csv(StringIO(csv_content))
    return install_test_dataset(dataframe, filename)


def clear_test_dataset() -> None:
    with data_service._lock:
        data_service._official_dataset = None
        data_service._official_profile = None
        data_service._official_dataset_error = None
