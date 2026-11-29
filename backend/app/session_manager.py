"""
Session Management & Cryptographic Security Module
Handles cryptographically secure token generation, session lifecycle,
and collision-free isolated data storage.
"""
import time
import secrets
import threading
from pathlib import Path
from typing import Optional
from dataclasses import dataclass
from app.config import settings

@dataclass
class SessionMetadata:
    session_id: str
    created_at: float
    last_accessed_at: float
    active_requests: int
    data_path: Optional[Path] = None

class SessionManager:
    """
    Thread-safe session manager that:
    1. Generates unguessable 256-bit entropy tokens via Python's `secrets` module.
    2. Rejects browser-supplied arbitrary tokens not in the active registry.
    3. Guarantees that active in-flight requests prevent file deletion during cleanup.
    4. Enforces isolated parquet cache paths per session.
    """
    def __init__(self, sessions_dir: Path = settings.SESSION_DIR, ttl_seconds: int = settings.SESSION_TTL_SECONDS):
        self.sessions_dir = sessions_dir
        self.ttl_seconds = ttl_seconds
        self._sessions: dict[str, SessionMetadata] = {}
        self._lock = threading.Lock()

    def generate_token(self) -> str:
        """Generates a URL-safe cryptographically secure token."""
        return secrets.token_urlsafe(settings.SESSION_TOKEN_BYTES)

    def create_session(self) -> SessionMetadata:
        """Creates and registers a new secure session."""
        token = self.generate_token()
        now = time.time()
        session_file = self.sessions_dir / f"{token}.parquet"
        
        metadata = SessionMetadata(
            session_id=token,
            created_at=now,
            last_accessed_at=now,
            active_requests=0,
            data_path=session_file
        )
        
        with self._lock:
            self._sessions[token] = metadata
            
        return metadata

    def validate_session(self, session_id: Optional[str]) -> bool:
        """Validates that a session exists, is registered, and has not expired."""
        if not session_id or not isinstance(session_id, str):
            return False
            
        now = time.time()
        with self._lock:
            meta = self._sessions.get(session_id)
            if not meta:
                return False
            # Check if expired
            if (now - meta.last_accessed_at) > self.ttl_seconds and meta.active_requests == 0:
                return False
            return True

    def touch_session(self, session_id: str) -> bool:
        """Refreshes last_accessed timestamp for a valid session."""
        with self._lock:
            meta = self._sessions.get(session_id)
            if meta:
                meta.last_accessed_at = time.time()
                return True
            return False

    def acquire_request(self, session_id: str) -> bool:
        """
        Marks an in-flight active request for the session.
        Prevents cleanup worker from deleting the session files while working.
        """
        with self._lock:
            meta = self._sessions.get(session_id)
            if not meta:
                return False
            meta.active_requests += 1
            meta.last_accessed_at = time.time()
            return True

    def release_request(self, session_id: str) -> None:
        """Decrements active request counter when request completes."""
        with self._lock:
            meta = self._sessions.get(session_id)
            if meta and meta.active_requests > 0:
                meta.active_requests -= 1
                meta.last_accessed_at = time.time()

    def get_session(self, session_id: str) -> Optional[SessionMetadata]:
        """Retrieves session metadata if valid."""
        with self._lock:
            return self._sessions.get(session_id)

    def cleanup_expired_sessions(self, custom_ttl: Optional[int] = None) -> int:
        """
        Removes expired sessions from memory and disk.
        CRITICAL: Never deletes sessions with active_requests > 0.
        """
        ttl = custom_ttl if custom_ttl is not None else self.ttl_seconds
        now = time.time()
        expired_tokens = []

        with self._lock:
            for token, meta in list(self._sessions.items()):
                # Safety guard: Never delete if active requests are in progress
                if meta.active_requests > 0:
                    continue
                if (now - meta.last_accessed_at) >= ttl:
                    expired_tokens.append(token)
                    del self._sessions[token]

        # Clean up disk files outside the lock to avoid holding the mutex during I/O
        purged_count = 0
        for token in expired_tokens:
            target_file = self.sessions_dir / f"{token}.parquet"
            try:
                if target_file.exists():
                    target_file.unlink()
                purged_count += 1
            except OSError:
                pass

        return purged_count

# Global singleton session manager instance
session_manager = SessionManager()
