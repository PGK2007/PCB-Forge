from __future__ import annotations

import pytest
from fastapi import HTTPException

from app.routes import analysis
from app.schemas import ImageInput


def test_auto_fails_clearly_when_no_local_detector_is_ready(monkeypatch):
    monkeypatch.setattr(analysis, "load_image_bytes", lambda *_args: b"image")
    monkeypatch.setattr(analysis, "detector_status", lambda: {"ultralytics_installed": False, "weights_found": False, "ready": True})
    monkeypatch.setattr(analysis, "dspcbsd_status", lambda: {"available": False})
    request = analysis.PCBDetectionRequest(
        image=ImageInput(mime_type="image/png", base64_data="aW1hZ2U="), engine="auto",
    )
    with pytest.raises(HTTPException) as error:
        analysis.detect_uploaded_pcb(request)
    assert error.value.status_code == 503
    assert "No local PCB detector is ready" in error.value.detail


def test_auto_uses_ready_nine_class_model(monkeypatch):
    monkeypatch.setattr(analysis, "load_image_bytes", lambda *_args: b"image")
    monkeypatch.setattr(analysis, "detector_status", lambda: {"ultralytics_installed": True, "weights_found": False, "ready": True})
    monkeypatch.setattr(analysis, "dspcbsd_status", lambda: {"available": True})
    monkeypatch.setattr(analysis, "detect_dspcbsd", lambda image: {"model_name": "DsPCBSD YOLOv8n (9 classes)"})
    request = analysis.PCBDetectionRequest(
        image=ImageInput(mime_type="image/png", base64_data="aW1hZ2U="), engine="auto",
    )
    assert analysis.detect_uploaded_pcb(request)["model_name"] == "DsPCBSD YOLOv8n (9 classes)"


def test_explicit_trained_engine_reports_missing_weights(monkeypatch):
    monkeypatch.setattr(analysis, "load_image_bytes", lambda *_args: b"image")
    monkeypatch.setattr(analysis, "detector_status", lambda: {
        "ultralytics_installed": False,
        "weights_found": False,
        "ready": True,
    })
    request = analysis.PCBDetectionRequest(
        image=ImageInput(mime_type="image/png", base64_data="aW1hZ2U="),
        engine="trained",
    )
    with pytest.raises(HTTPException) as error:
        analysis.detect_uploaded_pcb(request)
    assert error.value.status_code == 503
    assert "trained PCB detector is not ready" in error.value.detail


