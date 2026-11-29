"""
Data Service Layer for ApnoMart Platform
Handles file ingestion (CSV/XLSX), encoding fallbacks, session-isolated
Parquet persistence, official dataset loading, and dataset profiling.
"""
import io
import re
import threading
from pathlib import Path
from typing import Optional
# pyrefly: ignore[missing-import]
# pyrefly: ignore[missing-import]
import numpy as np
import pandas as pd

from app.config import settings
from app.schema_detector import DatasetProfile, SchemaDetector

OFFICIAL_REQUIRED_COLUMNS = (
    "Order_ID",
    "Order_Date",
    "Month",
    "Day_of_Week",
    "Region",
    "City",
    "Category",
    "Product",
    "Customer_Segment",
    "Quantity",
    "Sales",
    "Discount",
    "Profit",
    "Profit_Margin",
    "Payment_Method",
)

OFFICIAL_NUMERIC_COLUMNS = (
    "Quantity",
    "Sales",
    "Discount",
    "Profit",
    "Profit_Margin",
)

class DataServiceError(Exception):
    """Custom exception for data service operations."""
    pass

class DataService:
    """
    Provides a shared official dataset and isolated storage for uploaded datasets.
    """
    def __init__(
        self,
        sessions_dir: Path = settings.SESSION_DIR,
        official_dataset_path: Path = settings.OFFICIAL_DATASET_PATH,
    ):
        self.sessions_dir = sessions_dir
        self.official_dataset_path = Path(official_dataset_path).resolve()
        self._profiles: dict[str, DatasetProfile] = {}
        self._lock = threading.Lock()
        self._official_load_lock = threading.Lock()
        self._official_dataset: Optional[pd.DataFrame] = None
        self._official_profile: Optional[DatasetProfile] = None
        self._official_dataset_error: Optional[str] = None

    @property
    def official_dataset_available(self) -> bool:
        with self._lock:
            return self._official_dataset is not None

    @property
    def official_dataset_error(self) -> Optional[str]:
        with self._lock:
            return self._official_dataset_error

    def _set_official_dataset_error(self, message: str) -> None:
        with self._lock:
            self._official_dataset = None
            self._official_profile = None
            self._official_dataset_error = message

    @staticmethod
    def _validate_official_dataset(df: pd.DataFrame) -> None:
        missing_columns = [
            column for column in OFFICIAL_REQUIRED_COLUMNS if column not in df.columns
        ]
        if missing_columns:
            raise DataServiceError(
                "Official ApnoMart dataset is missing required columns."
            )

        if df.columns.duplicated().any():
            raise DataServiceError(
                "Official ApnoMart dataset contains duplicate column names."
            )

        if len(df.index) != settings.OFFICIAL_DATASET_ROW_COUNT:
            raise DataServiceError(
                f"Official ApnoMart dataset must contain exactly "
                f"{settings.OFFICIAL_DATASET_ROW_COUNT} records."
            )

        required_data = df.loc[:, OFFICIAL_REQUIRED_COLUMNS]
        if required_data.isna().to_numpy().any():
            raise DataServiceError(
                "Official ApnoMart dataset contains missing required values."
            )

        for column in OFFICIAL_REQUIRED_COLUMNS:
            if required_data[column].dtype == object:
                values = required_data[column].astype("string").str.strip()
                if values.eq("").any():
                    raise DataServiceError(
                        "Official ApnoMart dataset contains blank required values."
                    )

        for column in OFFICIAL_NUMERIC_COLUMNS:
            values = pd.to_numeric(required_data[column], errors="coerce")
            if values.isna().any() or not np.isfinite(values.to_numpy(dtype=float)).all():
                raise DataServiceError(
                    "Official ApnoMart dataset contains invalid numeric values."
                )

        parsed_dates = pd.to_datetime(
            required_data["Order_Date"],
            errors="coerce",
            format="mixed",
        )
        if parsed_dates.isna().any():
            raise DataServiceError(
                "Official ApnoMart dataset contains invalid Order_Date values."
            )

        expected_months = parsed_dates.dt.strftime("%Y-%m")
        observed_months = required_data["Month"].astype("string").str.strip()
        if not observed_months.eq(expected_months.astype("string")).all():
            raise DataServiceError(
                "Official ApnoMart dataset contains inconsistent Month values."
            )

        expected_weekdays = parsed_dates.dt.day_name().str.casefold()
        observed_weekdays = (
            required_data["Day_of_Week"].astype("string").str.strip().str.casefold()
        )
        if not observed_weekdays.eq(expected_weekdays.astype("string")).all():
            raise DataServiceError(
                "Official ApnoMart dataset contains inconsistent Day_of_Week values."
            )

    def load_official_dataset(self) -> DatasetProfile:
        """Loads and validates the shared official CSV once per service instance."""
        with self._official_load_lock:
            with self._lock:
                if self._official_dataset is not None and self._official_profile is not None:
                    return self._official_profile

            try:
                file_bytes = self.official_dataset_path.read_bytes()
            except FileNotFoundError as exc:
                message = "Official ApnoMart dataset file is missing."
                self._set_official_dataset_error(message)
                raise DataServiceError(message) from exc
            except OSError as exc:
                message = "Official ApnoMart dataset could not be read."
                self._set_official_dataset_error(message)
                raise DataServiceError(message) from exc

            try:
                df = self.read_tabular_file(file_bytes, self.official_dataset_path.name)
            except DataServiceError as exc:
                message = "Official ApnoMart dataset is not a valid CSV file."
                self._set_official_dataset_error(message)
                raise DataServiceError(message) from exc

            try:
                self._validate_official_dataset(df)
                profile = SchemaDetector.profile_dataset(
                    df,
                    self.official_dataset_path.name,
                    len(file_bytes),
                )
            except DataServiceError as exc:
                self._set_official_dataset_error(str(exc))
                raise
            except Exception as exc:
                message = "Official ApnoMart dataset could not be validated."
                self._set_official_dataset_error(message)
                raise DataServiceError(message) from exc

            with self._lock:
                self._official_dataset = df
                self._official_profile = profile
                self._official_dataset_error = None

            return profile

    def _resolve_session_path(self, session_id: str) -> Path:
        """
        Validates token format and resolves an isolated Parquet file path.
        Prevents path traversal attacks.
        """
        if not re.match(r'^[A-Za-z0-9_-]+$', session_id):
            raise DataServiceError("Invalid session token format.")
            
        target_path = (self.sessions_dir / f"{session_id}.parquet").resolve()
        
        # Verify the path is strictly within the sessions directory
        if not str(target_path).startswith(str(self.sessions_dir.resolve())):
            raise DataServiceError("Path traversal violation detected.")
            
        return target_path

    def read_tabular_file(self, file_bytes: bytes, filename: str) -> pd.DataFrame:
        """
        Reads CSV or Excel bytes into a Pandas DataFrame with automatic encoding fallbacks.
        Preserves original rows without mutations or silent deduplication.
        """
        if not file_bytes:
            raise DataServiceError("Uploaded file is empty (0 bytes).")

        lower_name = filename.lower()
        if lower_name.endswith('.csv'):
            encodings = ['utf-8', 'utf-8-sig', 'latin-1', 'cp1252']
            df = None
            last_err = None
            for enc in encodings:
                try:
                    df = pd.read_csv(io.BytesIO(file_bytes), encoding=enc)
                    break
                except UnicodeDecodeError as e:
                    last_err = e
                    continue
                except Exception as e:
                    raise DataServiceError(f"Failed to parse CSV file: {str(e)}")
            
            if df is None:
                raise DataServiceError(f"Could not decode CSV file with supported encodings (UTF-8, Latin-1). Error: {last_err}")
                
        elif lower_name.endswith('.xlsx'):
            try:
                df = pd.read_excel(io.BytesIO(file_bytes), engine='openpyxl')
            except Exception as e:
                raise DataServiceError(f"Failed to parse Excel (.xlsx) file: {str(e)}")
        else:
            raise DataServiceError(f"Unsupported file format '{filename}'. Allowed formats: .csv, .xlsx")

        if df.empty:
            raise DataServiceError("The uploaded dataset contains zero rows.")
            
        if len(df.columns) == 0:
            raise DataServiceError("The uploaded dataset contains zero columns.")

        return df

    def ingest_file(self, session_id: str, file_bytes: bytes, filename: str) -> DatasetProfile:
        """
        Ingests, profiles, and persists the dataset into session-isolated Parquet storage.
        """
        # Validate file size
        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if len(file_bytes) > max_bytes:
            raise DataServiceError(f"File size exceeds maximum allowable limit of {settings.MAX_UPLOAD_SIZE_MB}MB.")

        # Read into DataFrame
        df = self.read_tabular_file(file_bytes, filename)

        # Profile dataset using SchemaDetector
        profile = SchemaDetector.profile_dataset(df, filename, len(file_bytes))

        # Save to session-isolated Parquet file
        session_file = self._resolve_session_path(session_id)
        
        # Ensure column names are clean strings for Parquet compatibility
        df_to_save = df.copy()
        df_to_save.columns = [str(c) for c in df_to_save.columns]
        
        try:
            df_to_save.to_parquet(session_file, engine='pyarrow', index=False)
        except Exception as e:
            raise DataServiceError(f"Failed to persist dataset to isolated session storage: {str(e)}")

        with self._lock:
            self._profiles[session_id] = profile

        return profile

    def get_dataset(self, session_id: str) -> Optional[pd.DataFrame]:
        """
        Returns a deep copy of the shared official dataset.
        """
        with self._lock:
            if self._official_dataset is None:
                return None
            return self._official_dataset.copy(deep=True)

    def get_profile(self, session_id: str) -> Optional[DatasetProfile]:
        """
        Returns the shared official dataset profile for every session.
        """
        with self._lock:
            return self._official_profile

    def get_preview(self, session_id: str, limit: int = 15) -> list[dict]:
        """
        Returns the top N records from the session's dataset, formatted safely for JSON serialization.
        """
        df = self.get_dataset(session_id)
        if df is None:
            raise DataServiceError("No active dataset found for this session.")

        preview_limit = max(1, min(limit, 100))
        preview_df = df.head(preview_limit).copy()

        # Replace NaN / NaT / inf with None for clean JSON serialization
        preview_df = preview_df.replace([np.inf, -np.inf], None)
        preview_df = preview_df.where(pd.notnull(preview_df), None)

        # Convert Timestamps to ISO strings
        for col in preview_df.columns:
            if pd.api.types.is_datetime64_any_dtype(preview_df[col]):
                preview_df[col] = preview_df[col].dt.strftime('%Y-%m-%d')

        return preview_df.to_dict(orient="records")

    def delete_dataset(self, session_id: str) -> bool:
        """
        Purges the session-specific Parquet storage and cached profile.
        """
        session_file = self._resolve_session_path(session_id)
        with self._lock:
            self._profiles.pop(session_id, None)

        if session_file.exists():
            try:
                session_file.unlink()
                return True
            except OSError as e:
                raise DataServiceError(f"Failed to delete session dataset file: {str(e)}")
        return False

    def has_dataset(self, session_id: str) -> bool:
        """Reports whether the shared official dataset is ready."""
        return self.official_dataset_available

# Global data service singleton
data_service = DataService()
