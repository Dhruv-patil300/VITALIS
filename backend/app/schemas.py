from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ProfileCreate(BaseModel):
    first_name: str = Field(min_length=1, max_length=60)
    last_name: str = Field(default="", max_length=60)
    goal: str = Field(default="Feel more energized", max_length=120)
    age_range: str | None = Field(default=None, max_length=30)
    diet_preference: str = Field(default="Flexible / no preference", max_length=40)


class ProfileRead(ProfileCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int


class HabitCreate(BaseModel):
    habit_name: str = Field(min_length=1, max_length=100)
    logged_on: date = Field(default_factory=date.today)
    completed: bool = True


class HabitRename(BaseModel):
    old_name: str = Field(min_length=1, max_length=100)
    new_name: str = Field(min_length=1, max_length=100)


class HabitDefinition(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    icon: str = Field(default="leaf", max_length=20)
    position: int = Field(default=0, ge=0, le=100)


class HabitsReplace(BaseModel):
    habits: list[HabitDefinition] = Field(default_factory=list, max_length=50)


class MealCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    meal_type: str = Field(default="snack", max_length=30)
    notes: str | None = Field(default=None, max_length=300)
    client_id: str | None = Field(default=None, max_length=64)
    logged_on: date | None = None
    time: str | None = Field(default=None, max_length=12)


class WorkoutCreate(BaseModel):
    activity: str = Field(min_length=1, max_length=120)
    minutes: int = Field(gt=0, le=1440)
    notes: str | None = Field(default=None, max_length=300)
    client_id: str | None = Field(default=None, max_length=64)
    logged_on: date | None = None
    time: str | None = Field(default=None, max_length=12)


class WaterCreate(BaseModel):
    glasses: int = Field(ge=0, le=24)
    logged_on: date = Field(default_factory=date.today)


class MoodCreate(BaseModel):
    mood: int = Field(ge=1, le=5)
    logged_on: date = Field(default_factory=date.today)


class SleepCreate(BaseModel):
    # Hours may be left out when only the quality is known; the API stores neither if both are empty.
    hours: float = Field(default=0, ge=0, le=24)
    quality: int | None = Field(default=None, ge=1, le=5)
    logged_on: date = Field(default_factory=date.today)


class RoutineCreate(BaseModel):
    step: str = Field(min_length=1, max_length=100)
    completed: bool = True
    logged_on: date = Field(default_factory=date.today)


class JournalCreate(BaseModel):
    logged_on: date = Field(default_factory=date.today)
    notes: str = Field(min_length=1, max_length=5000)
    skin_photo_consent: bool = False


class SettingsModel(BaseModel):
    water_goal: int = Field(default=8, ge=1, le=24)
    movement_goal: int = Field(default=30, ge=1, le=600)
    weekly_movement_goal: int = Field(default=150, ge=1, le=3000)
    reminder_time: str = Field(default="20:00", max_length=5)
    notifications: bool = False


class CoachingContext(BaseModel):
    water: int = Field(default=0, ge=0, le=24)
    water_goal: int = Field(default=8, ge=1, le=24)
    movement: int = Field(default=0, ge=0, le=1440)
    habits_done: int = Field(default=0, ge=0, le=50)
    habits_total: int = Field(default=0, ge=0, le=50)
    streak: int = Field(default=0, ge=0, le=1000)
    sleep_hours: float = Field(default=0, ge=0, le=24)
    hour: int = Field(default=12, ge=0, le=23)


class CoachingRequest(BaseModel):
    goal: str = Field(default="feel well", max_length=120)
    focus: str = Field(default="general", max_length=40)
    context: CoachingContext | None = None


class CoachingResponse(BaseModel):
    provider: str = "rules"
    message: str
    medical_notice: str = "General wellness information only; not a diagnosis or treatment plan."


class EntryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    logged_at: datetime


class ImportPayload(BaseModel):
    version: int = 1
    exported_at: str | None = None
    profile: dict[str, Any] | None = None
    settings: dict[str, Any] | None = None
    habits: list[dict[str, Any]] = Field(default_factory=list)
    days: dict[str, Any] = Field(default_factory=dict)
