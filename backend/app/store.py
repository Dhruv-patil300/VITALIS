"""SQLite persistence for Vitalis, using only the Python standard library.

One small module owns the schema and every query, so the API routes stay thin.
SQLite keeps the prototype zero-setup; set VITALIS_DB to move the database file.
"""
from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, Iterator
from uuid import uuid4

DEFAULT_DB = Path(__file__).resolve().parent.parent / "vitalis.db"
DB_PATH = Path(os.getenv("VITALIS_DB", DEFAULT_DB))

SCHEMA = """
CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL DEFAULT '',
    goal TEXT NOT NULL DEFAULT 'Feel more energized',
    age_range TEXT,
    diet_preference TEXT NOT NULL DEFAULT 'Flexible / no preference',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS habit_defs (
    name TEXT PRIMARY KEY,
    icon TEXT NOT NULL DEFAULT 'leaf',
    position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS habit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    habit_name TEXT NOT NULL,
    logged_on TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 1,
    UNIQUE (habit_name, logged_on)
);
CREATE INDEX IF NOT EXISTS ix_habit_logs_logged_on ON habit_logs (logged_on);
CREATE TABLE IF NOT EXISTS water_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    logged_on TEXT NOT NULL UNIQUE,
    glasses INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS mood_logs (
    logged_on TEXT PRIMARY KEY,
    mood INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sleep_logs (
    logged_on TEXT PRIMARY KEY,
    hours REAL NOT NULL,
    quality INTEGER
);
CREATE TABLE IF NOT EXISTS routine_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    step TEXT NOT NULL,
    logged_on TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 1,
    UNIQUE (step, logged_on)
);
CREATE TABLE IF NOT EXISTS meal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id TEXT UNIQUE,
    name TEXT NOT NULL,
    meal_type TEXT NOT NULL DEFAULT 'snack',
    notes TEXT,
    logged_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS workout_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id TEXT UNIQUE,
    activity TEXT NOT NULL,
    minutes INTEGER NOT NULL,
    notes TEXT,
    logged_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS skin_journal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    logged_on TEXT NOT NULL,
    notes TEXT NOT NULL,
    skin_photo_consent INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    water_goal INTEGER NOT NULL DEFAULT 8,
    movement_goal INTEGER NOT NULL DEFAULT 30,
    weekly_movement_goal INTEGER NOT NULL DEFAULT 150,
    reminder_time TEXT NOT NULL DEFAULT '20:00',
    notifications INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_meals_logged_at ON meal_entries (logged_at);
CREATE INDEX IF NOT EXISTS ix_workouts_logged_at ON workout_entries (logged_at);
CREATE INDEX IF NOT EXISTS ix_skin_logged_on ON skin_journal_entries (logged_on);
"""

DEFAULT_SETTINGS = {
    "water_goal": 8,
    "movement_goal": 30,
    "weekly_movement_goal": 150,
    "reminder_time": "20:00",
    "notifications": False,
}


def _now() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


def _today() -> str:
    return date.today().isoformat()


def _clock(iso: str) -> str:
    """Display time for an ISO timestamp, without a platform-specific format."""
    try:
        return datetime.fromisoformat(iso).strftime("%I:%M %p").lstrip("0")
    except ValueError:
        return ""


def _logged_at(day: str, clock: str | None) -> str:
    """Build a timestamp for a date that may not be today."""
    if clock:
        for pattern in ("%I:%M %p", "%H:%M", "%I:%M%p"):
            try:
                parsed = datetime.strptime(clock.strip(), pattern).time()
                return f"{day}T{parsed.strftime('%H:%M:%S')}"
            except ValueError:
                continue
    return f"{day}T12:00:00"


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    finally:
        connection.close()


def _habit_icon(name: str) -> str:
    """A habit adopted from an old log still gets an icon that says what it is."""
    lower = name.lower()
    if "water" in lower or "hydrat" in lower:
        return "water"
    if "skin" in lower or "spf" in lower or "morning" in lower:
        return "sun"
    if any(word in lower for word in ("move", "walk", "stretch", "workout", "run", "yoga")):
        return "walk"
    if any(word in lower for word in ("wind down", "sleep", "night", "bed", "rest")):
        return "moon"
    if any(word in lower for word in ("journal", "gratitude", "read", "breathe")):
        return "sparkles"
    return "leaf"


def _columns(db: sqlite3.Connection, table: str) -> set[str]:
    return {row["name"] for row in db.execute(f"PRAGMA table_info({table})")}


def _ensure_columns(db: sqlite3.Connection) -> None:
    """Add columns introduced after the first release, without losing data."""
    if "client_id" not in _columns(db, "meal_entries"):
        db.execute("ALTER TABLE meal_entries ADD COLUMN client_id TEXT")
    if "client_id" not in _columns(db, "workout_entries"):
        db.execute("ALTER TABLE workout_entries ADD COLUMN client_id TEXT")
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS ix_meals_client_id ON meal_entries (client_id)")
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS ix_workouts_client_id ON workout_entries (client_id)")


def init_db() -> None:
    with connect() as db:
        db.executescript(SCHEMA)
        _ensure_columns(db)
        db.execute(
            """INSERT OR IGNORE INTO settings
               (id, water_goal, movement_goal, weekly_movement_goal, reminder_time, notifications)
               VALUES (1, ?, ?, ?, ?, ?)""",
            (
                DEFAULT_SETTINGS["water_goal"],
                DEFAULT_SETTINGS["movement_goal"],
                DEFAULT_SETTINGS["weekly_movement_goal"],
                DEFAULT_SETTINGS["reminder_time"],
                int(DEFAULT_SETTINGS["notifications"]),
            ),
        )
        # Adopt habits that already have logs so they survive a fresh definitions table.
        existing = db.execute("SELECT COUNT(*) AS total FROM habit_defs").fetchone()["total"]
        if existing == 0:
            rows = db.execute(
                "SELECT habit_name FROM habit_logs GROUP BY habit_name ORDER BY MIN(id)"
            ).fetchall()
            for position, row in enumerate(rows):
                db.execute(
                    "INSERT OR IGNORE INTO habit_defs (name, icon, position) VALUES (?, ?, ?)",
                    (row["habit_name"], _habit_icon(row["habit_name"]), position),
                )
        # Habits adopted before icons were inferred are all leaves; give them a name that fits.
        for row in db.execute("SELECT name FROM habit_defs WHERE icon = 'leaf'").fetchall():
            icon = _habit_icon(row["name"])
            if icon != "leaf":
                db.execute("UPDATE habit_defs SET icon = ? WHERE name = ?", (icon, row["name"]))


# --- profiles ---------------------------------------------------------------

def save_profile(payload: dict) -> dict:
    with connect() as db:
        existing = db.execute("SELECT id FROM profiles ORDER BY id DESC LIMIT 1").fetchone()
        values = (
            payload["first_name"],
            payload.get("last_name") or "",
            payload.get("goal") or "Feel more energized",
            payload.get("age_range"),
            payload.get("diet_preference") or "Flexible / no preference",
        )
        if existing:
            profile_id = existing["id"]
            db.execute(
                """UPDATE profiles SET first_name = ?, last_name = ?, goal = ?,
                   age_range = ?, diet_preference = ? WHERE id = ?""",
                (*values, profile_id),
            )
        else:
            cursor = db.execute(
                """INSERT INTO profiles (first_name, last_name, goal, age_range, diet_preference, created_at)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (*values, _now()),
            )
            profile_id = cursor.lastrowid
        row = db.execute("SELECT * FROM profiles WHERE id = ?", (profile_id,)).fetchone()
    return dict(row)


def create_profile(payload: dict) -> dict:
    return save_profile(payload)


def get_profile(profile_id: int) -> dict | None:
    with connect() as db:
        row = db.execute("SELECT * FROM profiles WHERE id = ?", (profile_id,)).fetchone()
    return dict(row) if row else None


def latest_profile() -> dict | None:
    with connect() as db:
        row = db.execute("SELECT * FROM profiles ORDER BY id DESC LIMIT 1").fetchone()
    return dict(row) if row else None


# --- habit definitions ------------------------------------------------------

def list_habit_defs() -> list[dict]:
    with connect() as db:
        rows = db.execute(
            "SELECT name, icon, position FROM habit_defs ORDER BY position, rowid"
        ).fetchall()
    return [dict(row) for row in rows]


def replace_habit_defs(items: list[dict]) -> list[dict]:
    """Save the whole ordered list and drop logs for habits that were removed."""
    cleaned = []
    seen = set()
    for position, item in enumerate(items):
        name = str(item.get("name", "")).strip()[:100]
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        icon = str(item.get("icon") or "leaf")[:20]
        cleaned.append((name, icon, position))
    with connect() as db:
        if cleaned:
            keep = [row[0] for row in cleaned]
            marks = ",".join("?" for _ in keep)
            db.execute(f"DELETE FROM habit_defs WHERE name NOT IN ({marks})", keep)
            db.execute(f"DELETE FROM habit_logs WHERE habit_name NOT IN ({marks})", keep)
        else:
            db.execute("DELETE FROM habit_defs")
            db.execute("DELETE FROM habit_logs")
        for name, icon, position in cleaned:
            db.execute(
                """INSERT INTO habit_defs (name, icon, position) VALUES (?, ?, ?)
                   ON CONFLICT (name) DO UPDATE SET icon = excluded.icon, position = excluded.position""",
                (name, icon, position),
            )
    return list_habit_defs()


def rename_habit(old_name: str, new_name: str) -> list[dict]:
    clean = new_name.strip()[:100]
    if not clean:
        return list_habit_defs()
    with connect() as db:
        row = db.execute("SELECT position, icon FROM habit_defs WHERE name = ?", (old_name,)).fetchone()
        position = row["position"] if row else 0
        icon = (row["icon"] if row else None) or _habit_icon(clean)
        db.execute("DELETE FROM habit_defs WHERE name = ?", (old_name,))
        db.execute(
            """INSERT INTO habit_defs (name, icon, position) VALUES (?, ?, ?)
               ON CONFLICT (name) DO UPDATE SET icon = excluded.icon, position = excluded.position""",
            (clean, icon, position),
        )
        db.execute("UPDATE OR REPLACE habit_logs SET habit_name = ? WHERE habit_name = ?", (clean, old_name))
    return list_habit_defs()


def delete_habit(name: str) -> None:
    with connect() as db:
        db.execute("DELETE FROM habit_defs WHERE name = ?", (name,))
        db.execute("DELETE FROM habit_logs WHERE habit_name = ?", (name,))


# --- daily entries ----------------------------------------------------------

def upsert_habit(habit_name: str, logged_on: str, completed: bool) -> dict:
    with connect() as db:
        db.execute(
            """INSERT INTO habit_logs (habit_name, logged_on, completed) VALUES (?, ?, ?)
               ON CONFLICT (habit_name, logged_on) DO UPDATE SET completed = excluded.completed""",
            (habit_name, logged_on, int(completed)),
        )
        db.execute(
            "INSERT OR IGNORE INTO habit_defs (name, icon, position) VALUES (?, ?, 0)",
            (habit_name, _habit_icon(habit_name)),
        )
        row = db.execute(
            "SELECT * FROM habit_logs WHERE habit_name = ? AND logged_on = ?", (habit_name, logged_on)
        ).fetchone()
    return dict(row)


def upsert_water(glasses: int, logged_on: str) -> dict:
    with connect() as db:
        db.execute(
            """INSERT INTO water_logs (logged_on, glasses) VALUES (?, ?)
               ON CONFLICT (logged_on) DO UPDATE SET glasses = excluded.glasses""",
            (logged_on, glasses),
        )
        row = db.execute("SELECT * FROM water_logs WHERE logged_on = ?", (logged_on,)).fetchone()
    return dict(row)


def set_mood(mood: int, logged_on: str) -> dict:
    with connect() as db:
        db.execute(
            """INSERT INTO mood_logs (logged_on, mood) VALUES (?, ?)
               ON CONFLICT (logged_on) DO UPDATE SET mood = excluded.mood""",
            (logged_on, mood),
        )
    return {"logged_on": logged_on, "mood": mood}


def get_sleep(logged_on: str) -> dict | None:
    with connect() as db:
        row = db.execute("SELECT hours, quality FROM sleep_logs WHERE logged_on = ?", (logged_on,)).fetchone()
    if not row:
        return None
    return {"hours": round(row["hours"], 2) or None, "quality": row["quality"]}


def set_sleep(hours: float | None, quality: int | None, logged_on: str) -> dict:
    """Hours and quality are independent: a night can be rated before its hours are known."""
    try:
        clean = max(0.0, min(24.0, float(hours or 0)))
    except (TypeError, ValueError):
        clean = 0.0
    clean_quality = quality if quality and 1 <= quality <= 5 else None
    with connect() as db:
        if clean <= 0 and clean_quality is None:
            db.execute("DELETE FROM sleep_logs WHERE logged_on = ?", (logged_on,))
            return {"logged_on": logged_on, "hours": None, "quality": None}
        db.execute(
            """INSERT INTO sleep_logs (logged_on, hours, quality) VALUES (?, ?, ?)
               ON CONFLICT (logged_on) DO UPDATE SET hours = excluded.hours, quality = excluded.quality""",
            (logged_on, clean, clean_quality),
        )
    return {"logged_on": logged_on, "hours": clean or None, "quality": clean_quality}


def set_routine(step: str, completed: bool, logged_on: str) -> dict:
    with connect() as db:
        db.execute(
            """INSERT INTO routine_logs (step, logged_on, completed) VALUES (?, ?, ?)
               ON CONFLICT (step, logged_on) DO UPDATE SET completed = excluded.completed""",
            (step, logged_on, int(completed)),
        )
    return {"step": step, "logged_on": logged_on, "completed": completed}


def add_meal(
    name: str,
    meal_type: str,
    notes: str | None,
    client_id: str | None = None,
    logged_on: str | None = None,
    clock: str | None = None,
) -> dict:
    entry_id = client_id or uuid4().hex
    logged_at = _logged_at(logged_on or _today(), clock)
    with connect() as db:
        db.execute(
            """INSERT INTO meal_entries (client_id, name, meal_type, notes, logged_at)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT (client_id) DO UPDATE SET name = excluded.name,
                 meal_type = excluded.meal_type, logged_at = excluded.logged_at""",
            (entry_id, name, meal_type, notes, logged_at),
        )
        row = db.execute("SELECT * FROM meal_entries WHERE client_id = ?", (entry_id,)).fetchone()
    return dict(row)


def add_workout(
    activity: str,
    minutes: int,
    notes: str | None,
    client_id: str | None = None,
    logged_on: str | None = None,
    clock: str | None = None,
) -> dict:
    entry_id = client_id or uuid4().hex
    logged_at = _logged_at(logged_on or _today(), clock)
    with connect() as db:
        db.execute(
            """INSERT INTO workout_entries (client_id, activity, minutes, notes, logged_at)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT (client_id) DO UPDATE SET activity = excluded.activity,
                 minutes = excluded.minutes, logged_at = excluded.logged_at""",
            (entry_id, activity, minutes, notes, logged_at),
        )
        row = db.execute("SELECT * FROM workout_entries WHERE client_id = ?", (entry_id,)).fetchone()
    return dict(row)


def delete_meal(entry_id: str) -> bool:
    with connect() as db:
        cursor = db.execute(
            "DELETE FROM meal_entries WHERE client_id = ? OR CAST(id AS TEXT) = ?",
            (entry_id, entry_id),
        )
    return cursor.rowcount > 0


def delete_workout(entry_id: str) -> bool:
    with connect() as db:
        cursor = db.execute(
            "DELETE FROM workout_entries WHERE client_id = ? OR CAST(id AS TEXT) = ?",
            (entry_id, entry_id),
        )
    return cursor.rowcount > 0


def add_skin_entry(notes: str, logged_on: str, consent: bool) -> dict:
    with connect() as db:
        cursor = db.execute(
            "INSERT INTO skin_journal_entries (logged_on, notes, skin_photo_consent) VALUES (?, ?, ?)",
            (logged_on, notes, int(consent)),
        )
        row = db.execute(
            "SELECT * FROM skin_journal_entries WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()
    return dict(row)


def list_skin_entries(limit: int = 20) -> list[dict]:
    with connect() as db:
        rows = db.execute(
            "SELECT id, logged_on, notes FROM skin_journal_entries ORDER BY logged_on DESC, id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]


# --- settings ---------------------------------------------------------------

def get_settings() -> dict:
    with connect() as db:
        row = db.execute("SELECT * FROM settings WHERE id = 1").fetchone()
    if row:
        data = dict(row)
        data.pop("id", None)
        data["notifications"] = bool(data["notifications"])
        return data
    return dict(DEFAULT_SETTINGS)


def save_settings(payload: dict) -> dict:
    current = get_settings()
    current.update({key: value for key, value in payload.items() if value is not None})
    with connect() as db:
        db.execute(
            """UPDATE settings SET water_goal = ?, movement_goal = ?, weekly_movement_goal = ?,
               reminder_time = ?, notifications = ? WHERE id = 1""",
            (
                int(current["water_goal"]),
                int(current["movement_goal"]),
                int(current["weekly_movement_goal"]),
                str(current["reminder_time"]),
                int(bool(current["notifications"])),
            ),
        )
    return get_settings()


# --- summary ----------------------------------------------------------------

def _entry_payload(row: sqlite3.Row) -> dict:
    return {
        "id": row["client_id"] or str(row["id"]),
        "name": row["name"] if "name" in row.keys() else row["activity"],
        "logged_at": row["logged_at"],
    }


def day_summary(on: str) -> dict:
    with connect() as db:
        habits = db.execute(
            "SELECT habit_name, completed FROM habit_logs WHERE logged_on = ? ORDER BY id", (on,)
        ).fetchall()
        water = db.execute("SELECT glasses FROM water_logs WHERE logged_on = ?", (on,)).fetchone()
        meals = db.execute(
            "SELECT id, client_id, name, meal_type, logged_at FROM meal_entries WHERE substr(logged_at, 1, 10) = ? ORDER BY logged_at",
            (on,),
        ).fetchall()
        workouts = db.execute(
            "SELECT id, client_id, activity, minutes, logged_at FROM workout_entries WHERE substr(logged_at, 1, 10) = ? ORDER BY logged_at",
            (on,),
        ).fetchall()
        mood = db.execute("SELECT mood FROM mood_logs WHERE logged_on = ?", (on,)).fetchone()
        sleep = db.execute("SELECT hours, quality FROM sleep_logs WHERE logged_on = ?", (on,)).fetchone()
        routine = db.execute(
            "SELECT step, completed FROM routine_logs WHERE logged_on = ? ORDER BY id", (on,)
        ).fetchall()
    profile = latest_profile()
    return {
        "date": on,
        "habits": [
            {"habit_name": row["habit_name"], "completed": bool(row["completed"])} for row in habits
        ],
        "water_glasses": water["glasses"] if water else 0,
        "meals": [
            {
                "id": row["client_id"] or str(row["id"]),
                "name": row["name"],
                "meal_type": row["meal_type"],
                "logged_at": row["logged_at"],
            }
            for row in meals
        ],
        "workouts": [
            {
                "id": row["client_id"] or str(row["id"]),
                "activity": row["activity"],
                "minutes": row["minutes"],
                "logged_at": row["logged_at"],
            }
            for row in workouts
        ],
        "mood": mood["mood"] if mood else None,
        "sleep": (
            {"hours": round(sleep["hours"], 2) or None, "quality": sleep["quality"]} if sleep else None
        ),
        "routine": [row["step"] for row in routine if row["completed"]],
        "habit_defs": list_habit_defs(),
        "profile": (
            {
                "first_name": profile["first_name"],
                "last_name": profile["last_name"],
                "goal": profile["goal"],
                "age_range": profile["age_range"] or "",
                "diet_preference": profile["diet_preference"],
            }
            if profile
            else None
        ),
    }


def _all_days() -> list[str]:
    with connect() as db:
        dates: set[str] = set()
        for table in ("habit_logs", "water_logs", "mood_logs", "routine_logs", "sleep_logs"):
            dates.update(row["logged_on"] for row in db.execute(f"SELECT DISTINCT logged_on FROM {table}"))
        for table in ("meal_entries", "workout_entries"):
            dates.update(
                row["day"]
                for row in db.execute(f"SELECT DISTINCT substr(logged_at, 1, 10) AS day FROM {table}")
            )
        dates.update(row["logged_on"] for row in db.execute("SELECT DISTINCT logged_on FROM skin_journal_entries"))
    return sorted(dates)


def range_summary(days: int = 30) -> list[dict]:
    """Only days with data, so a quiet week does not create phantom summaries."""
    start = (date.today() - timedelta(days=days - 1)).isoformat()
    return [day_summary(on) for on in _all_days() if on >= start]


def day_payload(db: sqlite3.Connection, on: str) -> dict:
    meals = db.execute(
        "SELECT client_id, id, name, meal_type, logged_at FROM meal_entries WHERE substr(logged_at, 1, 10) = ? ORDER BY logged_at",
        (on,),
    ).fetchall()
    workouts = db.execute(
        "SELECT client_id, id, activity, minutes, logged_at FROM workout_entries WHERE substr(logged_at, 1, 10) = ? ORDER BY logged_at",
        (on,),
    ).fetchall()
    checks = [
        row["habit_name"]
        for row in db.execute(
            "SELECT habit_name FROM habit_logs WHERE logged_on = ? AND completed = 1 ORDER BY id", (on,)
        )
    ]
    water = db.execute("SELECT glasses FROM water_logs WHERE logged_on = ?", (on,)).fetchone()
    mood = db.execute("SELECT mood FROM mood_logs WHERE logged_on = ?", (on,)).fetchone()
    sleep = db.execute("SELECT hours, quality FROM sleep_logs WHERE logged_on = ?", (on,)).fetchone()
    routine = [
        row["step"]
        for row in db.execute(
            "SELECT step FROM routine_logs WHERE logged_on = ? AND completed = 1 ORDER BY id", (on,)
        )
    ]
    return {
        "checks": checks,
        "water": water["glasses"] if water else 0,
        "mood": mood["mood"] if mood else None,
        "sleep": (
            {"hours": round(sleep["hours"], 2) or None, "quality": sleep["quality"]} if sleep else None
        ),
        "routine": routine,
        "meals": [
            {
                "id": row["client_id"] or str(row["id"]),
                "name": row["name"],
                "kind": row["meal_type"],
                "time": _clock(row["logged_at"]),
            }
            for row in meals
        ],
        "workouts": [
            {
                "id": row["client_id"] or str(row["id"]),
                "name": row["activity"],
                "minutes": row["minutes"],
                "time": _clock(row["logged_at"]),
            }
            for row in workouts
        ],
    }


# --- export / import --------------------------------------------------------

def export_all() -> dict:
    with connect() as db:
        days = {on: day_payload(db, on) for on in _all_days()}
    return {
        "version": 1,
        "exported_at": _now(),
        "profile": latest_profile(),
        "settings": get_settings(),
        "habits": list_habit_defs(),
        "days": days,
    }


def _text(value: Any, limit: int, fallback: str = "") -> str:
    if not isinstance(value, str):
        return fallback
    return value.strip()[:limit] or fallback


def import_all(payload: dict) -> dict:
    """Replace all data with a backup. Only called for an explicit restore."""
    days = payload.get("days") if isinstance(payload.get("days"), dict) else {}
    saved_days = 0
    with connect() as db:
        for table in (
            "profiles",
            "habit_defs",
            "habit_logs",
            "water_logs",
            "mood_logs",
            "sleep_logs",
            "routine_logs",
            "meal_entries",
            "workout_entries",
            "skin_journal_entries",
        ):
            db.execute(f"DELETE FROM {table}")

        for position, habit in enumerate(payload.get("habits") or []):
            if not isinstance(habit, dict):
                continue
            name = _text(habit.get("name"), 100)
            if name:
                db.execute(
                    "INSERT OR IGNORE INTO habit_defs (name, icon, position) VALUES (?, ?, ?)",
                    (name, _text(habit.get("icon"), 20, "leaf"), position),
                )

        for on, day in days.items():
            try:
                date.fromisoformat(str(on))
            except ValueError:
                continue
            if not isinstance(day, dict):
                continue
            saved_days += 1
            for name in day.get("checks") or []:
                clean = _text(name, 100)
                if clean:
                    db.execute(
                        "INSERT OR IGNORE INTO habit_logs (habit_name, logged_on, completed) VALUES (?, ?, 1)",
                        (clean, on),
                    )
            try:
                glasses = max(0, min(24, int(day.get("water") or 0)))
            except (TypeError, ValueError):
                glasses = 0
            if glasses:
                db.execute(
                    "INSERT OR REPLACE INTO water_logs (logged_on, glasses) VALUES (?, ?)", (on, glasses)
                )
            try:
                mood = int(day.get("mood") or 0)
            except (TypeError, ValueError):
                mood = 0
            if 1 <= mood <= 5:
                db.execute("INSERT OR REPLACE INTO mood_logs (logged_on, mood) VALUES (?, ?)", (on, mood))
            sleep = day.get("sleep")
            if isinstance(sleep, dict):
                try:
                    hours = float(sleep.get("hours") or 0)
                except (TypeError, ValueError):
                    hours = 0
                try:
                    quality = int(sleep.get("quality") or 0)
                except (TypeError, ValueError):
                    quality = 0
                hours = max(0.0, min(24.0, hours))
                quality = quality if 1 <= quality <= 5 else 0
                if hours > 0 or quality:
                    db.execute(
                        "INSERT OR REPLACE INTO sleep_logs (logged_on, hours, quality) VALUES (?, ?, ?)",
                        (on, round(hours, 2), quality or None),
                    )
            for step in day.get("routine") or []:
                clean = _text(step, 100)
                if clean:
                    db.execute(
                        "INSERT OR REPLACE INTO routine_logs (step, logged_on, completed) VALUES (?, ?, 1)",
                        (clean, on),
                    )
            for meal in day.get("meals") or []:
                if not isinstance(meal, dict):
                    continue
                name = _text(meal.get("name"), 160)
                if not name:
                    continue
                db.execute(
                    """INSERT OR REPLACE INTO meal_entries (client_id, name, meal_type, notes, logged_at)
                       VALUES (?, ?, ?, NULL, ?)""",
                    (
                        _text(meal.get("id"), 64) or uuid4().hex,
                        name,
                        _text(meal.get("kind"), 30, "snack"),
                        _logged_at(on, meal.get("time")),
                    ),
                )
            for workout in day.get("workouts") or []:
                if not isinstance(workout, dict):
                    continue
                name = _text(workout.get("name"), 120)
                try:
                    minutes = int(workout.get("minutes") or 0)
                except (TypeError, ValueError):
                    minutes = 0
                if not name or minutes <= 0:
                    continue
                db.execute(
                    """INSERT OR REPLACE INTO workout_entries (client_id, activity, minutes, notes, logged_at)
                       VALUES (?, ?, ?, NULL, ?)""",
                    (
                        _text(workout.get("id"), 64) or uuid4().hex,
                        name,
                        minutes,
                        _logged_at(on, workout.get("time")),
                    ),
                )

        profile = payload.get("profile")
        if isinstance(profile, dict) and _text(profile.get("first_name"), 60):
            db.execute(
                """INSERT INTO profiles (first_name, last_name, goal, age_range, diet_preference, created_at)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (
                    _text(profile.get("first_name"), 60),
                    _text(profile.get("last_name"), 60),
                    _text(profile.get("goal"), 120, "Feel more energized"),
                    _text(profile.get("age_range"), 30) or None,
                    _text(profile.get("diet_preference"), 40, "Flexible / no preference"),
                    _now(),
                ),
            )

        settings = payload.get("settings")
        if isinstance(settings, dict):
            merged = get_settings()
            for key in ("water_goal", "movement_goal", "weekly_movement_goal"):
                try:
                    merged[key] = int(settings.get(key) or merged[key])
                except (TypeError, ValueError):
                    pass
            merged["reminder_time"] = _text(settings.get("reminder_time"), 5, merged["reminder_time"])
            merged["notifications"] = bool(settings.get("notifications"))
            db.execute(
                """UPDATE settings SET water_goal = ?, movement_goal = ?, weekly_movement_goal = ?,
                   reminder_time = ?, notifications = ? WHERE id = 1""",
                (
                    merged["water_goal"],
                    merged["movement_goal"],
                    merged["weekly_movement_goal"],
                    merged["reminder_time"],
                    int(merged["notifications"]),
                ),
            )

    return {"ok": True, "days": saved_days}
