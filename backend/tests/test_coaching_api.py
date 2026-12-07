from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_reports_local_rule_provider():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "ai_provider": "rules"}

def test_coach_returns_safe_general_wellness_guidance():
    response = client.post("/api/coach/suggest", json={"focus": "skincare", "goal": "support skin"})
    assert response.status_code == 200
    result = response.json()
    assert result["provider"] == "rules"
    assert "not a diagnosis" in result["medical_notice"]
    assert "sunscreen" in result["message"].lower()

def test_unknown_focus_uses_generic_fallback():
    response = client.post("/api/coach/suggest", json={"focus": "unknown"})
    assert response.status_code == 200
    assert response.json()["provider"] == "rules"

def test_coach_rejects_unbounded_inputs():
    response = client.post("/api/coach/suggest", json={"focus": "x" * 50})
    assert response.status_code == 422
