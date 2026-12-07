from .schemas import CoachingRequest, CoachingResponse

SAFE_SUGGESTIONS = {
    "skincare": "Keep a simple routine: gentle cleansing, moisturizer, and broad-spectrum sunscreen. Introduce products gradually and stop if irritation occurs.",
    "nutrition": "Aim for regular, satisfying meals with a variety of foods you enjoy. Adapt suggestions to allergies and personal needs; seek a qualified clinician for therapeutic diets.",
    "movement": "Choose comfortable movement that fits your current ability, and take rest when needed. Stop if you feel pain, dizziness, or unusual shortness of breath.",
    "sleep": "A consistent, relaxing wind-down can support rest. Sleep needs vary, so notice what helps you feel rested.",
    "general": "Choose one small, comfortable step today, such as a short walk, a glass of water, or a calming bedtime routine.",
}

GOAL_KEYWORDS = {
    "skincare": ("skin",),
    "nutrition": ("eat", "food", "diet", "nourish"),
    "movement": ("move", "walk", "strength", "energy", "active"),
    "sleep": ("sleep", "rest", "wind down"),
}


def _focus_from_goal(goal: str) -> str:
    text = goal.lower()
    for focus, keywords in GOAL_KEYWORDS.items():
        if any(word in text for word in keywords):
            return focus
    return "general"


def _context_line(request: CoachingRequest) -> str:
    """One short, factual nudge drawn from the day, never a judgement."""
    context = request.context
    if not context:
        return ""
    if context.habits_total and context.habits_done >= context.habits_total:
        return "Everything you planned is checked off — rest is part of the routine too."
    if context.streak >= 3:
        return f"{context.streak} days in a row. Keeping today small is how that continues."
    low_water = context.water < max(1, context.water_goal // 3)
    if low_water and context.hour >= 13:
        return f"You have logged {context.water} of {context.water_goal} glasses so far; a glass now is an easy next step."
    if context.movement == 0 and context.hour >= 16:
        return "Nothing logged for movement yet. Even ten minutes counts as a real session."
    if context.sleep_hours and context.sleep_hours < 6 and context.hour >= 12:
        return f"About {context.sleep_hours:g} hours last night. A gentler pace and an earlier wind-down are enough for today."
    if context.hour < 11:
        return "It is still early — one gentle choice now can shape the rest of the day."
    return ""


def suggest(request: CoachingRequest) -> CoachingResponse:
    focus = request.focus.strip().lower()
    if focus not in SAFE_SUGGESTIONS:
        focus = _focus_from_goal(request.goal)
    base = SAFE_SUGGESTIONS.get(focus, SAFE_SUGGESTIONS["general"])
    lead = _context_line(request)
    message = f"{lead} {base}".strip() if lead else base
    return CoachingResponse(message=message)
