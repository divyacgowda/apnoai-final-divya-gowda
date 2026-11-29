"""
Application Configuration and Environment Settings
"""
from pathlib import Path
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
SESSIONS_DIR = DATA_DIR / "sessions"
UPLOADS_DIR = DATA_DIR / "uploads"
OFFICIAL_DATASET_PATH = (UPLOADS_DIR / "apnomart-sales-data.csv").resolve()
OFFICIAL_DATASET_ROW_COUNT = 1200

# Ensure runtime directories exist
SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

class Settings(BaseModel):
    APP_NAME: str = "ApnoMart — Executive Intelligence Platform"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    
    # Strictly restricted development CORS origins
    ALLOWED_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ]
    
    # Session Management Security
    SESSION_TOKEN_BYTES: int = 32          # 32 bytes = 256 bits of cryptographic entropy
    SESSION_TTL_SECONDS: int = 7200         # 2 hours inactivity timeout
    SESSION_DIR: Path = SESSIONS_DIR
    UPLOAD_DIR: Path = UPLOADS_DIR
    
    # Data bounds
    MAX_UPLOAD_SIZE_MB: int = 50
    OFFICIAL_DATASET_PATH: Path = OFFICIAL_DATASET_PATH
    OFFICIAL_DATASET_ROW_COUNT: int = OFFICIAL_DATASET_ROW_COUNT

settings = Settings()
