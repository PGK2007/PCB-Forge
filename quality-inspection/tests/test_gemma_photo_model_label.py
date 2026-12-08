import io
from unittest.mock import Mock

from PIL import Image

from app.gemini_client import GeneratedJSON
from app.gemma_photo_inspect import inspect_photo_with_gemma


def test_photo_report_names_the_model_that_actually_answered():
    image = Image.new("RGB", (80, 60), (20, 90, 50))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    gemini = Mock()
    gemini.generate_json.return_value = GeneratedJSON({
        "is_pcb": True,
        "summary": "A suspected open circuit is visible for human review.",
        "defects": [{
            "label": "open_circuit", "confidence": 0.91, "box_2d": [100, 100, 300, 300],
            "description": "A thin section of copper appears interrupted near the center.",
            "visual_evidence": "A narrow gap is visible across the highlighted trace.",
            "possible_impact": "If the copper is physically discontinuous, the connected signal may be interrupted.",
            "recommended_action": "Inspect the trace under magnification before rework.",
            "verification_step": "Check continuity between the trace endpoints.",
        }],
    }, "gemini-3.6-flash")

    result = inspect_photo_with_gemma(gemini, "gemini-3.8-flash", buffer.getvalue())

    assert "gemini-3.6-flash" in result["model_name"]
    assert result["model_weights"] == "gemini-3.6-flash"
    assert result["summary"].startswith("A suspected open circuit")
    finding = result["detections"][0]
    assert finding["description"].startswith("A thin section")
    assert finding["possible_impact"].startswith("If the copper")
    assert finding["verification_step"].startswith("Check continuity")
    call = gemini.generate_json.call_args.kwargs
    assert call["request_timeout_sec"] == 15
    assert call["max_attempts"] == 1
    assert call["fast_vision"] is True
    assert call["max_vision_models"] == 2


def test_non_pcb_photo_is_not_reported_as_a_clean_board():
    image = Image.new("RGB", (80, 60), (30, 40, 50))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    gemini = Mock()
    gemini.generate_json.return_value = {
        "is_pcb": False,
        "summary": "This is not a PCB photo.",
        "defects": [{"label": "short", "confidence": 0.99, "box_2d": [100, 100, 300, 300]}],
    }

    result = inspect_photo_with_gemma(gemini, "gemini-3.8-flash", buffer.getvalue())

    assert result["is_pcb"] is False
    assert result["detections"] == []
    assert "not a PCB" in result["summary"]
