from __future__ import annotations

import io
import numpy as np
from PIL import Image

from app import dspcbsd_detector as detector


class Tensor:
    def __init__(self, values): self.values = values
    def cpu(self): return self
    def tolist(self): return self.values


class Boxes:
    xyxy = Tensor([[2, 3, 20, 22], [1, 1, 9, 9]])
    cls = Tensor([0, 1])
    conf = Tensor([0.8, 0.2])
    def __len__(self): return 2


class Prediction:
    names = {i: n for i, n in enumerate(["BMFO", "CFO", "CS", "HB", "MB", "OP", "SC", "SH", "SP"])}
    boxes = Boxes()


def test_external_detector_uses_exact_names_and_per_class_thresholds(monkeypatch):
    stream = io.BytesIO()
    Image.new("RGB", (48, 32), "white").save(stream, format="PNG")
    names = detector.class_names()
    thresholds = {name: 0.3 for name in names}
    thresholds["CFO"] = 0.31
    class FakeModel:
        names = Prediction.names
        def predict(self, **kwargs):
            assert kwargs["conf"] == 0.3
            assert kwargs["device"] == "cpu"
            return [Prediction()]
    monkeypatch.setattr(detector, "model_status", lambda: {"available": True})
    monkeypatch.setattr(detector, "_load_model", lambda _path: FakeModel())
    monkeypatch.setattr(detector.json, "loads", lambda _text: thresholds)
    result = detector.detect_dspcbsd(stream.getvalue())
    assert [d["class_name"] for d in result["detections"]] == ["BMFO"]
    assert result["model_name"] == "DsPCBSD YOLOv8n (9 classes)"
    assert result["annotated_image_base64"]


def test_class_file_order_is_nine_classes():
    assert len(detector.class_names()) == 9
    assert detector.class_names()[0] == "BMFO"
