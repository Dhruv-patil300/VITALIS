from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _day(offset: int) -> str:
    return (date.today() - timedelta(days=offset)).isoformat()


def test_habit_definitions_can_be_replaced_renamed_and_deleted():
    payload = {"habits": [{"name": "Def A", "icon": "sun", "position": 0}, {"name": "Def B", "icon": "leaf", "position": 1}]}
    saved = client.put("/api/habits", json=payload)
    assert saved.status_code == 200
    assert [habit["name"] for habit in saved.json()["habits"]] == ["Def A", "Def B"]

    renamed = client.post("/api/habits/rename", json={"old_name": "Def A", "new_name": "Def A2"})
    assert renamed.status_code == 200
    names = [habit["name"] for habit in renamed.json()["habits"]]
    assert "Def A2" in names and "Def A" not in names

    deleted = client.delete("/api/habits/Def B")
    assert deleted.status_code == 200
    remaining = client.get("/api/habits").json()["habits"]
    assert all(habit["name"] != "Def B" for habit in remaining)


def test_mood_and_routine_are_returned_in_the_summary():
    day = "2001-03-03"
    assert client.post("/api/mood", json={"mood": 4, "logged_on": day}).status_code == 201
    assert client.post("/api/routine", json={"step": "Cleanse", "completed": True, "logged_on": day}).status_code == 201
    assert client.post("/api/routine", json={"step": "SPF", "completed": False, "logged_on": day}).status_code == 201
    summary = client.get("/api/summary", params={"on": day}).json()
    assert summary["mood"] == 4
    assert summary["routine"] == ["Cleanse"]


def test_sleep_is_saved_read_back_and_exported():
    day = "2001-04-04"
    saved = client.post("/api/sleep", json={"hours": 7.5, "quality": 4, "logged_on": day})
    assert saved.status_code == 201
    assert saved.json()["hours"] == 7.5

    summary = client.get("/api/summary", params={"on": day}).json()
    assert summary["sleep"] == {"hours": 7.5, "quality": 4}

    dump = client.get("/api/export").json()
    assert dump["days"][day]["sleep"]["hours"] == 7.5

    assert client.post("/api/import", json=dump).status_code == 200
    restored = client.get("/api/summary", params={"on": day}).json()
    assert restored["sleep"]["hours"] == 7.5 and restored["sleep"]["quality"] == 4


def test_sleep_quality_can_be_saved_without_hours():
    day = "2001-04-05"
    saved = client.post("/api/sleep", json={"quality": 5, "logged_on": day})
    assert saved.status_code == 201
    assert saved.json()["hours"] is None and saved.json()["quality"] == 5

    summary = client.get("/api/summary", params={"on": day}).json()
    assert summary["sleep"] == {"hours": None, "quality": 5}

    hours_only = client.post("/api/sleep", json={"hours": 8, "logged_on": day})
    assert hours_only.json()["quality"] == 5
    assert client.get("/api/summary", params={"on": day}).json()["sleep"]["hours"] == 8


def test_history_returns_days_with_data():
    day = _day(2)
    client.post("/api/water", json={"glasses": 4, "logged_on": day})
    response = client.get("/api/history", params={"days": 7})
    assert response.status_code == 200
    assert any(entry["date"] == day for entry in response.json()["days"])


def test_settings_round_trip():
    original = client.get("/api/settings").json()
    updated = client.put(
        "/api/settings",
        json={
            "water_goal": 10,
            "movement_goal": 45,
            "weekly_movement_goal": 210,
            "reminder_time": "08:30",
            "notifications": True,
        },
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["water_goal"] == 10 and body["reminder_time"] == "08:30" and body["notifications"] is True
    client.put("/api/settings", json=original)


def test_meal_can_be_deleted_by_client_id():
    entry_id = "pytest-meal-1"
    created = client.post("/api/meals", json={"name": "Test bowl", "client_id": entry_id, "meal_type": "lunch"})
    assert created.status_code == 201
    assert created.json()["id"] == entry_id
    assert client.delete(f"/api/meals/{entry_id}").json()["ok"] is True
    summary = client.get("/api/summary").json()
    assert all(meal["id"] != entry_id for meal in summary["meals"])


def test_skin_journal_entries_can_be_read_back():
    assert client.post("/api/skin-journal", json={"notes": "Felt calmer today", "logged_on": _day(1)}).status_code == 201
    entries = client.get("/api/skin-journal").json()["entries"]
    assert any(entry["notes"] == "Felt calmer today" for entry in entries)


def test_coach_uses_context():
    response = client.post(
        "/api/coach/suggest",
        json={
            "goal": "Feel more energized",
            "focus": "general",
            "context": {"water": 1, "water_goal": 8, "movement": 0, "hour": 16, "streak": 0},
        },
    )
    assert response.status_code == 200
    message = response.json()["message"]
    assert "1 of 8" in message or "ten minutes" in message


def test_profile_saves_update_instead_of_appending():
    first = client.post("/api/profiles", json={"first_name": "Ada"})
    second = client.post("/api/profiles", json={"first_name": "Grace"})
    assert first.status_code == 201 and second.status_code == 201
    summary = client.get("/api/summary").json()
    assert summary["profile"]["first_name"] == "Grace"


def test_export_and_import_round_trip():
    day = _day(3)
    client.post("/api/water", json={"glasses": 5, "logged_on": day})
    client.post("/api/mood", json={"mood": 3, "logged_on": day})
    client.post("/api/meals", json={"name": "Backup soup", "client_id": "backup-soup", "logged_on": day, "time": "1:15 PM"})

    dump = client.get("/api/export").json()
    assert dump["days"][day]["water"] == 5
    assert dump["days"][day]["mood"] == 3

    restore = client.post("/api/import", json=dump)
    assert restore.status_code == 200
    after = client.get("/api/summary", params={"on": day}).json()
    assert after["water_glasses"] == 5
    assert after["mood"] == 3
    assert any(meal["name"] == "Backup soup" for meal in after["meals"])
