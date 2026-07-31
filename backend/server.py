"""Attendance+ runs fully offline on-device and does not require a backend service."""

from typing import Any

app: dict[str, Any] = {
    "name": "Attendance+",
    "mode": "offline",
    "message": "This app uses local SQLite storage and never requires a server.",
}

__all__ = ["app"]
