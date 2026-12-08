"""Isolated inference adapter for PCB Model zip's nine-class YOLOv8 checkpoint."""
from __future__ import annotations

import base64
import importlib.util
import io
import json
import time
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = ROOT / "models" / "dspcbsd"
WEIGHTS = MODEL_DIR / "best.pt"
CLASSES_FILE = MODEL_DIR / "classes.txt"
THRESHOLDS_FILE = MODEL_DIR / "best_thresholds.json"
MAX_IMAGE_PIXELS = 30_000_000


def class_names() -> list[str]:
    rows = CLASSES_FILE.read_text(encoding="utf-8").splitlines()
    indexed = {}
    for row in rows:
        idx, name = row.split(":", 1)
        indexed[int(idx.strip())] = name.strip()
    if sorted(indexed) != list(range(9)):
        raise ValueError("The nine-class model class list is invalid.")
    return [indexed[i] for i in range(9)]


def model_status() -> dict[str, Any]:
    exists = WEIGHTS.is_file() and CLASSES_FILE.is_file() and THRESHOLDS_FILE.is_file()
    return {
        "available": bool(exists and importlib.util.find_spec("ultralytics")),
        "weights_found": WEIGHTS.is_file(),
        "ultralytics_installed": importlib.util.find_spec("ultralytics") is not None,
        "weights_path": str(WEIGHTS),
        "classes": class_names() if CLASSES_FILE.is_file() else [],
    }


@lru_cache(maxsize=1)
def _load_model(path: str):
    from ultralytics import YOLO
    return YOLO(path)


def _validate_names(names: Any, expected: list[str]) -> None:
    actual = [names[i] for i in range(len(names))] if isinstance(names, dict) else list(names)
    if [str(v) for v in actual] != expected:
        raise ValueError("The checkpoint class order does not match models/dspcbsd/classes.txt.")


def detect_dspcbsd(image_bytes: bytes) -> dict[str, Any]:
    if not image_bytes:
        raise ValueError("The uploaded image is empty.")
    if not model_status()["available"]:
        raise RuntimeError("The nine-class detector is unavailable. Install quality-inspection/requirements-yolo.txt and restart the inspection API.")
    try:
        opened = Image.open(io.BytesIO(image_bytes))
        if opened.width * opened.height > MAX_IMAGE_PIXELS:
            raise ValueError("Image dimensions are too large to inspect safely.")
        image = opened.convert("RGB")
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Could not read this image. Upload a valid PNG, JPG, or WEBP board photo.") from exc

    names = class_names()
    thresholds = json.loads(THRESHOLDS_FILE.read_text(encoding="utf-8"))
    if set(thresholds) != set(names) or any(not 0 < float(v) < 1 for v in thresholds.values()):
        raise ValueError("The model confidence thresholds do not match its nine classes.")
    model = _load_model(str(WEIGHTS))
    _validate_names(model.names, names)
    started = time.perf_counter()
    result = model.predict(source=np.asarray(image), conf=min(map(float, thresholds.values())), imgsz=640, device="cpu", verbose=False)[0]
    inference_ms = round((time.perf_counter() - started) * 1000)
    detections = []
    draw = ImageDraw.Draw(image)
    boxes = result.boxes
    if boxes is not None and len(boxes):
        for coords, class_id, confidence in zip(boxes.xyxy.cpu().tolist(), boxes.cls.cpu().tolist(), boxes.conf.cpu().tolist()):
            label = names[int(class_id)]
            score = float(confidence)
            if score < float(thresholds[label]):
                continue
            x1, y1, x2, y2 = (round(float(v), 1) for v in coords)
            detections.append({"id": len(detections) + 1, "class_name": label, "confidence": round(score, 4), "bbox": {"x1": x1, "y1": y1, "x2": x2, "y2": y2}})
            draw.rectangle((x1, y1, x2, y2), outline="#ff4d4f", width=max(2, image.width // 500))
            draw.text((x1, max(0, y1 - 16)), f"{label} {score:.0%}", fill="#ff4d4f")
    output = io.BytesIO()
    image.save(output, format="JPEG", quality=88, optimize=True)
    return {"model_name": "DsPCBSD YOLOv8n (9 classes)", "model_weights": WEIGHTS.name, "image_width": image.width, "image_height": image.height, "inference_ms": inference_ms, "detections": detections, "annotated_image_base64": base64.b64encode(output.getvalue()).decode("ascii")}
