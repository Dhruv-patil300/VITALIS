from datetime import date

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import schemas, store
from .coaching import suggest

store.init_db()

app = FastAPI(title="VITALIS API", version="0.4.0", description="Private personal wellness tracking API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", "http://127.0.0.1:5173",
        "http://localhost:4173", "http://127.0.0.1:4173",
        "http://localhost", "https://localhost", "capacitor://localhost",
    ],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.middleware("http")
async def local_only(request: Request, call_next):
    # This prototype has no account authentication. Keep private records on the local machine.
    client_host = request.client.host if request.client else ""
    if request.url.path.startswith("/api/") and client_host not in {"127.0.0.1", "::1", "testclient"}:
        return JSONResponse(status_code=403, content={"detail": "This local prototype accepts connections only from this device."})
    return await call_next(request)


@app.get("/api/health")
def health():
    return {"status": "ok", "ai_provider": "rules"}


@app.get("/api/summary")
def summary(on: date | None = None):
    return store.day_summary((on or date.today()).isoformat())


@app.get("/api/history")
def history(days: int = 30):
    profile = store.latest_profile()
    return {
        "days": store.range_summary(max(1, min(days, 365))),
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


@app.post("/api/profiles", response_model=schemas.ProfileRead, status_code=201)
def create_profile(payload: schemas.ProfileCreate):
    return store.save_profile(payload.model_dump())


@app.get("/api/profiles/{profile_id}", response_model=schemas.ProfileRead)
def get_profile(profile_id: int):
    profile = store.get_profile(profile_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


# --- habits -----------------------------------------------------------------

@app.get("/api/habits")
def habit_definitions():
    return {"habits": store.list_habit_defs()}


@app.put("/api/habits")
def replace_habit_definitions(payload: schemas.HabitsReplace):
    return {"habits": store.replace_habit_defs([habit.model_dump() for habit in payload.habits])}


@app.post("/api/habits/rename")
def rename_habit(payload: schemas.HabitRename):
    return {"habits": store.rename_habit(payload.old_name, payload.new_name)}


@app.post("/api/habits", status_code=201)
def log_habit(payload: schemas.HabitCreate):
    row = store.upsert_habit(payload.habit_name, payload.logged_on.isoformat(), payload.completed)
    return {"id": row["id"], "habit_name": row["habit_name"], "logged_on": row["logged_on"], "completed": bool(row["completed"])}


@app.delete("/api/habits/{habit_name}")
def delete_habit(habit_name: str):
    store.delete_habit(habit_name)
    return {"ok": True, "deleted": habit_name}


@app.post("/api/water", status_code=201)
def log_water(payload: schemas.WaterCreate):
    row = store.upsert_water(payload.glasses, payload.logged_on.isoformat())
    return {"id": row["id"], "logged_on": row["logged_on"], "glasses": row["glasses"]}


@app.post("/api/mood", status_code=201)
def log_mood(payload: schemas.MoodCreate):
    return store.set_mood(payload.mood, payload.logged_on.isoformat())


@app.post("/api/sleep", status_code=201)
def log_sleep(payload: schemas.SleepCreate):
    on = payload.logged_on.isoformat()
    # A field that was left out keeps its saved value, so hours and quality can be logged separately.
    existing = store.get_sleep(on) or {}
    hours = payload.hours if "hours" in payload.model_fields_set else existing.get("hours")
    quality = payload.quality if "quality" in payload.model_fields_set else existing.get("quality")
    return store.set_sleep(hours, quality, on)


@app.post("/api/routine", status_code=201)
def log_routine(payload: schemas.RoutineCreate):
    return store.set_routine(payload.step, payload.completed, payload.logged_on.isoformat())


@app.post("/api/meals", status_code=201)
def log_meal(payload: schemas.MealCreate):
    row = store.add_meal(
        payload.name,
        payload.meal_type,
        payload.notes,
        payload.client_id,
        payload.logged_on.isoformat() if payload.logged_on else None,
        payload.time,
    )
    return {
        "id": row["client_id"] or str(row["id"]),
        "name": row["name"],
        "meal_type": row["meal_type"],
        "logged_at": row["logged_at"],
    }


@app.delete("/api/meals/{entry_id}")
def remove_meal(entry_id: str):
    return {"ok": store.delete_meal(entry_id)}


@app.post("/api/workouts", status_code=201)
def log_workout(payload: schemas.WorkoutCreate):
    row = store.add_workout(
        payload.activity,
        payload.minutes,
        payload.notes,
        payload.client_id,
        payload.logged_on.isoformat() if payload.logged_on else None,
        payload.time,
    )
    return {
        "id": row["client_id"] or str(row["id"]),
        "activity": row["activity"],
        "minutes": row["minutes"],
        "logged_at": row["logged_at"],
    }


@app.delete("/api/workouts/{entry_id}")
def remove_workout(entry_id: str):
    return {"ok": store.delete_workout(entry_id)}


@app.get("/api/skin-journal")
def skin_journal(limit: int = 30):
    return {"entries": store.list_skin_entries(max(1, min(limit, 200)))}


@app.post("/api/skin-journal", status_code=201)
def create_skin_entry(payload: schemas.JournalCreate):
    row = store.add_skin_entry(payload.notes, payload.logged_on.isoformat(), payload.skin_photo_consent)
    return {
        "id": row["id"],
        "logged_on": row["logged_on"],
        "notes": row["notes"],
        "photo_stored": False,
    }


# --- settings and backup ----------------------------------------------------

@app.get("/api/settings")
def get_settings():
    return store.get_settings()


@app.put("/api/settings")
def save_settings(payload: schemas.SettingsModel):
    return store.save_settings(payload.model_dump())


@app.get("/api/export")
def export_data():
    return store.export_all()


@app.post("/api/import")
def import_data(payload: schemas.ImportPayload):
    return store.import_all(payload.model_dump())


@app.post("/api/coach/suggest", response_model=schemas.CoachingResponse)
def coach_suggest(payload: schemas.CoachingRequest):
    return suggest(payload)
