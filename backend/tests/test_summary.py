from datetime import date

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_summary_starts_empty_or_with_saved_rows():
    response = client.get("/api/summary", params={"on": "2001-01-01"})
    assert response.status_code == 200
    body = response.json()
    assert body["date"] == "2001-01-01"
    assert body["habits"] == []
    assert body["water_glasses"] == 0
    assert body["meals"] == []
    assert body["workouts"] == []


def test_water_upserts_one_row_per_day():
    day = "2001-02-02"
    first = client.post("/api/water", json={"glasses": 3, "logged_on": day})
    assert first.status_code == 201
    second = client.post("/api/water", json={"glasses": 6, "logged_on": day})
    assert second.status_code == 201
    summary = client.get("/api/summary", params={"on": day}).json()
    assert summary["water_glasses"] == 6


def test_water_rejects_impossible_glasses():
    assert client.post("/api/water", json={"glasses": 99}).status_code == 422


def test_habit_and_meal_show_up_in_the_summary():
    day = date.today().isoformat()
    assert client.post("/api/habits", json={"habit_name": "Summary test habit", "completed": True}).status_code == 201
    assert client.post("/api/meals", json={"name": "Summary test meal", "meal_type": "lunch"}).status_code == 201
    body = client.get("/api/summary").json()
    assert any(habit["habit_name"] == "Summary test habit" and habit["completed"] for habit in body["habits"])
    assert any(meal["name"] == "Summary test meal" for meal in body["meals"])
