"""
Phase 1 Automated Test Suite: Health Probe & Cryptographic Session Security
"""
# pyrefly: ignore[missing-import]
import pytest
# pyrefly: ignore[missing-import]
from fastapi.testclient import TestClient
from app.main import app
from app.session_manager import SessionManager, session_manager

client = TestClient(app)

def test_health_probe_returns_healthy_status():
    """Verify system health endpoint returns 200 with service metadata."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "ApnoMart" in data["service"]
    assert "version" in data
    assert "timestamp" in data

def test_session_creation_generates_unpredictable_secure_tokens():
    """Verify backend issues unpredictable tokens with high entropy."""
    tokens = set()
    for _ in range(50):
        response = client.post("/api/session/create")
        assert response.status_code == 201
        data = response.json()
        token = data["session_id"]
        assert len(token) >= 40  # 32 bytes base64 urlsafe string is ~43 chars
        assert token not in tokens
        tokens.add(token)
    assert len(tokens) == 50

def test_session_validation_accepts_valid_token():
    """Verify valid tokens authenticate successfully via X-Session-ID header."""
    create_res = client.post("/api/session/create")
    token = create_res.json()["session_id"]
    
    validate_res = client.get("/api/session/validate", headers={"X-Session-ID": token})
    assert validate_res.status_code == 200
    val_data = validate_res.json()
    assert val_data["valid"] is True
    assert val_data["session_id"] == token

def test_session_validation_rejects_arbitrary_untrusted_tokens():
    """Verify arbitrary browser-crafted tokens are strictly rejected with 401."""
    fake_token = "malicious_unregistered_client_token_12345"
    response = client.get("/api/session/validate", headers={"X-Session-ID": fake_token})
    assert response.status_code == 401
    assert "Invalid, unverified, or expired" in response.json()["detail"]

def test_session_validation_requires_header():
    """Verify 400 Bad Request when X-Session-ID header is missing."""
    response = client.get("/api/session/validate")
    assert response.status_code == 400

def test_session_cleanup_protects_active_requests(tmp_path):
    """
    Critical safety requirement:
    Ensure session cleanup NEVER deletes files belonging to active requests,
    even if the session has exceeded its TTL.
    """
    test_manager = SessionManager(sessions_dir=tmp_path, ttl_seconds=1)
    meta = test_manager.create_session()
    token = meta.session_id
    
    # Simulate an active ongoing request
    acquired = test_manager.acquire_request(token)
    assert acquired is True
    assert test_manager.get_session(token).active_requests == 1
    
    # Create dummy parquet file to verify disk preservation
    parquet_file = tmp_path / f"{token}.parquet"
    parquet_file.write_text("simulated_parquet_binary_payload")
    assert parquet_file.exists()
    
    # Attempt cleanup with 0-second TTL (expired)
    purged = test_manager.cleanup_expired_sessions(custom_ttl=0)
    
    # Active request must protect the session from deletion
    assert purged == 0
    assert test_manager.get_session(token) is not None
    assert parquet_file.exists()
    
    # Release the active request
    test_manager.release_request(token)
    assert test_manager.get_session(token).active_requests == 0
    
    # Now cleanup should safely purge the expired session
    purged_after_release = test_manager.cleanup_expired_sessions(custom_ttl=0)
    assert purged_after_release == 1
    assert test_manager.get_session(token) is None
    assert not parquet_file.exists()
