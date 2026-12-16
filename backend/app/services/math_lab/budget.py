"""Durable local request/token budget; no credentials or prompts are stored."""
from __future__ import annotations

import json
import os
import sqlite3
import time
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from .config import GroqMathLabConfig


class BudgetExceeded(RuntimeError):
    pass


class ProviderBlocked(RuntimeError):
    pass


@dataclass(frozen=True)
class BudgetReservation:
    request_id: str
    reserved_tokens: int


class BudgetLedger:
    """SQLite usage ledger with restrictive file permissions and atomic limits."""

    def __init__(self, config: GroqMathLabConfig, *, clock=time.time):
        self.config = config
        self.clock = clock
        self.path = config.ledger_path
        if str(self.path) != ":memory:":
            self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            try:
                os.chmod(self.path.parent, 0o700)
            except OSError:
                pass
            self._initialize()

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(str(self.path), timeout=5, isolation_level=None)
        connection.row_factory = sqlite3.Row
        return connection

    @contextmanager
    def _session(self):
        connection = self._connect()
        try:
            yield connection
        finally:
            connection.close()

    def _initialize(self) -> None:
        with self._session() as connection:
            connection.execute("PRAGMA journal_mode=DELETE")
            connection.execute("""
                CREATE TABLE IF NOT EXISTS requests (
                    request_id TEXT PRIMARY KEY,
                    run_id TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    utc_day TEXT NOT NULL,
                    reserved_tokens INTEGER NOT NULL,
                    actual_tokens INTEGER,
                    status TEXT NOT NULL,
                    http_status INTEGER,
                    latency_ms REAL,
                    model TEXT NOT NULL,
                    retry_after REAL
                )
            """)
            # Additive local-ledger evolution: preserve existing reservations and history.
            columns = {row["name"] for row in connection.execute("PRAGMA table_info(requests)")}
            for name, declaration in (
                ("error_type", "TEXT"), ("error_code", "TEXT"), ("error_param", "TEXT"),
                ("error_message", "TEXT"), ("provider_request_id", "TEXT"),
                ("rate_limits_json", "TEXT"),
            ):
                if name not in columns:
                    connection.execute(f"ALTER TABLE requests ADD COLUMN {name} {declaration}")
            connection.execute("""
                CREATE TABLE IF NOT EXISTS policy_events (
                    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at REAL NOT NULL,
                    utc_day TEXT NOT NULL,
                    event_type TEXT NOT NULL
                )
            """)
        if self.path.exists():
            os.chmod(self.path, 0o600)

    @staticmethod
    def _utc_day(timestamp: float) -> str:
        return datetime.fromtimestamp(timestamp, tz=timezone.utc).date().isoformat()

    def reserve(self, *, run_id: str, estimated_tokens: int, model: str) -> BudgetReservation:
        now = self.clock()
        day = self._utc_day(now)
        request_id = uuid4().hex
        reserved = max(0, int(estimated_tokens))
        with self._session() as connection:
            connection.execute("BEGIN IMMEDIATE")
            blocked = connection.execute(
                "SELECT 1 FROM policy_events WHERE utc_day=? AND event_type='http_402' LIMIT 1", (day,)
            ).fetchone()
            if blocked:
                connection.rollback()
                raise ProviderBlocked("Provider returned HTTP 402; calls are disabled for this UTC day")

            rows = connection.execute(
                "SELECT created_at, reserved_tokens, actual_tokens, run_id FROM requests WHERE utc_day=?",
                (day,),
            ).fetchall()
            if sum(1 for row in rows if row["run_id"] == run_id) >= self.config.max_requests_per_run:
                connection.rollback()
                raise BudgetExceeded("Per-run request budget reached")
            if len(rows) >= self.config.max_requests_per_day:
                connection.rollback()
                raise BudgetExceeded("Daily request budget reached")

            recent = [row for row in rows if now - row["created_at"] < 60]
            if len(recent) >= self.config.max_requests_per_minute:
                connection.rollback()
                raise BudgetExceeded("Per-minute request budget reached")
            recent_tokens = sum(
                row["actual_tokens"] if row["actual_tokens"] is not None else row["reserved_tokens"]
                for row in recent
            )
            if recent_tokens + reserved > self.config.max_tokens_per_minute:
                connection.rollback()
                raise BudgetExceeded("Per-minute token budget reached")
            daily_tokens = sum(
                row["actual_tokens"] if row["actual_tokens"] is not None else row["reserved_tokens"]
                for row in rows
            )
            if daily_tokens + reserved > self.config.max_tokens_per_day:
                connection.rollback()
                raise BudgetExceeded("Daily token budget reached")
            connection.execute(
                "INSERT INTO requests (request_id,run_id,created_at,utc_day,reserved_tokens,status,model) "
                "VALUES (?,?,?,?,?,'reserved',?)",
                (request_id, run_id, now, day, reserved, model),
            )
            connection.commit()
        if self.path.exists():
            os.chmod(self.path, 0o600)
        return BudgetReservation(request_id=request_id, reserved_tokens=reserved)

    def finish(
        self,
        reservation: BudgetReservation,
        *,
        status: str,
        http_status: int | None = None,
        actual_tokens: int | None = None,
        latency_ms: float | None = None,
        retry_after: float | None = None,
        diagnostics: dict | None = None,
    ) -> None:
        # Unknown usage remains NULL. The reservation is still counted conservatively
        # by reserve()/summary(), but is never presented as provider-reported usage.
        if actual_tokens is not None and (type(actual_tokens) is not int or actual_tokens < 0):
            raise ValueError("actual_tokens must be NULL or a native non-negative integer")
        charged = actual_tokens
        details = diagnostics or {}
        with self._session() as connection:
            connection.execute(
                "UPDATE requests SET actual_tokens=?, status=?, http_status=?, latency_ms=?, retry_after=?, "
                "error_type=?, error_code=?, error_param=?, error_message=?, provider_request_id=?, rate_limits_json=? "
                "WHERE request_id=?",
                (charged, status, http_status, latency_ms, retry_after,
                 details.get("error_type"), details.get("error_code"), details.get("error_param"),
                 details.get("error_message"), details.get("request_id"),
                 json.dumps(details.get("rate_limit_headers", {}), ensure_ascii=False, sort_keys=True),
                 reservation.request_id),
            )

    def block_after_payment_required(self) -> None:
        now = self.clock()
        with self._session() as connection:
            connection.execute(
                "INSERT INTO policy_events (created_at,utc_day,event_type) VALUES (?,?, 'http_402')",
                (now, self._utc_day(now)),
            )

    def consecutive_failures(self) -> int:
        day = self._utc_day(self.clock())
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT status FROM requests WHERE utc_day=? ORDER BY created_at DESC LIMIT 3", (day,)
            ).fetchall()
        count = 0
        for row in rows:
            if row["status"] == "success":
                break
            count += 1
        return count

    def summary(self, *, run_id: str | None = None) -> dict:
        day = self._utc_day(self.clock())
        with self._session() as connection:
            query = "SELECT * FROM requests WHERE utc_day=?"
            parameters: tuple = (day,)
            if run_id is not None:
                query += " AND run_id=?"
                parameters = (day, run_id)
            rows = connection.execute(query, parameters).fetchall()
        return {
            "utc_day": day,
            "requests": len(rows),
            "tokens_reserved_or_charged": sum(
                row["actual_tokens"] if row["actual_tokens"] is not None else row["reserved_tokens"]
                for row in rows
            ),
            "successful_requests": sum(row["status"] == "success" for row in rows),
            "failed_requests": sum(row["status"] not in {"success", "reserved"} for row in rows),
            "request_details": [
                {
                    "request_id": row["request_id"], "status": row["status"],
                    "http_status": row["http_status"], "latency_ms": row["latency_ms"],
                    "actual_tokens": row["actual_tokens"], "reserved_tokens": row["reserved_tokens"],
                    "budget_tokens_counted": row["actual_tokens"] if row["actual_tokens"] is not None else row["reserved_tokens"],
                    "consumption_unknown": row["actual_tokens"] is None,
                    "retry_after_seconds": row["retry_after"],
                    "error_type": row["error_type"], "error_code": row["error_code"],
                    "error_param": row["error_param"], "error_message": row["error_message"],
                    "provider_request_id": row["provider_request_id"],
                    "rate_limit_headers": json.loads(row["rate_limits_json"] or "{}"),
                    "model": row["model"],
                }
                for row in rows
            ],
        }
