"""Single-photo PCB defect inspection with ONE Gemma vision call (no YOLO weights needed).

Returns the same shape as pcb_defect_detector.detect_pcb_defects so the UI is unchanged.
"""
from __future__ import annotations

import base64
import io
import json
import time
from typing import Any

from PIL import Image, ImageDraw, ImageFont

from .image_utils import normalize_for_gemma

OUT_MAX_SIDE = 1600
CLASSES = ["missing_hole", "mouse_bite", "open_circuit", "short", "spur", "spurious_copper", "other"]

SCHEMA = {
    "type": "object",
    "properties": {
        "is_pcb": {"type": "boolean"},
        "summary": {"type": "string"},
        "defects": {
            "type": "array",
            "maxItems": 4,
            "items": {
                "type": "object",
                "properties": {
                    "label": {"type": "string", "enum": CLASSES},
                    "confidence": {"type": "number"},
                    "box_2d": {"type": "array", "items": {"type": "integer"}},
                    "description": {"type": "string"},
                    "visual_evidence": {"type": "string"},
                    "possible_impact": {"type": "string"},
                    "recommended_action": {"type": "string"},
                    "verification_step": {"type": "string"},
                },
                "required": ["label", "confidence", "box_2d", "description", "visual_evidence", "possible_impact", "recommended_action", "verification_step"],
            },
        }
    },
    "required": ["is_pcb", "summary", "defects"],
}

PROMPT = (
    "You are a careful PCB photo reviewer. First decide whether a printed circuit board is actually visible. "
    "For a non-PCB image, set is_pcb=false, explain briefly in summary, and return no defects. "
    "For a PCB, set is_pcb=true and list at most 4 clearly visible suspected manufacturing defects so each can be explained clearly; allowed labels: "
    + ", ".join(CLASSES) + ". Do not mistake silkscreen, normal pads, vias, or image annotations for defects. "
    "For each finding, give box_2d as [ymin,xmin,ymax,xmax] integers normalized to 0-1000 and confidence 0-1. "
    "Also provide: description (what the visible feature is and where), visual_evidence (what in this image supports it), "
    "possible_impact (conditional, no invented electrical diagnosis), recommended_action (practical next step), and "
    "verification_step (how a technician can confirm). Be specific but do not claim certainty from a photo. "
    "If no defect is clearly visible, return defects=[] and say the image cannot verify hidden layers or electrical continuity."
)

LEGACY_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string"},
        "findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "defect": {"type": "string"},
                    "severity": {"type": "string", "enum": ["low", "medium", "high"]},
                    "visual_evidence": {"type": "string"},
                    "recommendation": {"type": "string"},
                    "confidence": {"type": "number"},
                },
                "required": ["defect", "severity", "visual_evidence", "recommendation", "confidence"],
            },
        },
    },
    "required": ["summary", "findings"],
}


def _jpeg_part(image: Image.Image) -> tuple[bytes, str]:
    out = io.BytesIO()
    image.convert("RGB").save(out, format="JPEG", quality=88)
    return out.getvalue(), "image/jpeg"


def inspect_photo_legacy(gemini, model: str, image_bytes: bytes) -> dict[str, Any]:
    """Compatibility report for the earlier photo-review UI."""
    if not image_bytes:
        raise ValueError("The uploaded image is empty.")
    send_bytes, _ = normalize_for_gemma(image_bytes, None)
    image = Image.open(io.BytesIO(send_bytes)).convert("RGB")
    w, h = image.size
    parts = [_jpeg_part(image)]
    # Four deterministic close-ups give the legacy vision prompt more detail.
    for left, top, right, bottom in (
        (0, 0, w // 2, h // 2), (w // 2, 0, w, h // 2),
        (0, h // 2, w // 2, h), (w // 2, h // 2, w, h),
    ):
        parts.append(_jpeg_part(image.crop((left, top, right, bottom))))

    # Red marker strokes are user annotations; include their crop and identify it as such.
    import numpy as np
    pixels = np.asarray(image)
    red = (pixels[:, :, 0] > 180) & (pixels[:, :, 1] < 100) & (pixels[:, :, 2] < 100)
    ys, xs = np.where(red)
    marked = len(xs) >= 20
    if marked:
        pad = max(12, min(w, h) // 12)
        x1, x2 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
        y1, y2 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
        parts.append(_jpeg_part(image.crop((x1, y1, x2, y2))))

    data = gemini.generate_json(
        model=model,
        prompt=("Review this PCB photo and close-ups. Return only clearly visible manufacturing defects. "
                "Do not infer electrical faults. Treat any red circle/mark as a user annotation, not a defect. "
                + ("The final image part is the user-marked area; assess it separately." if marked else "")),
        response_schema=LEGACY_SCHEMA,
        temperature=0.1,
        max_output_tokens=1200,
        image_parts=parts,
        task_name="Photo PCB Inspector",
    )
    findings = data.get("findings") or []
    summary = str(data.get("summary") or "")
    if not findings:
        findings = [{
            "defect": "User-marked area for review" if marked else "No defect confidently identified",
            "severity": "uncertain",
            "visual_evidence": ("The image highlights a marked area; a photo cannot establish whether it is a physical defect."
                                if marked else "No defect was flagged; a photo cannot establish board health or electrical continuity."),
            "recommendation": "Inspect this area under magnification and verify electrically as appropriate.",
            "confidence": 0.0,
        }]
        summary = "No defect was flagged by the model. This is an inconclusive review, not a pass."
    return {"summary": summary, "findings": findings}


def _clamp_box(raw: Any) -> tuple[int, int, int, int] | None:
    try:
        y1, x1, y2, x2 = [float(v) for v in raw[:4]]
    except Exception:
        return None
    y1, y2 = sorted((max(0.0, min(1000.0, y1)), max(0.0, min(1000.0, y2))))
    x1, x2 = sorted((max(0.0, min(1000.0, x1)), max(0.0, min(1000.0, x2))))
    if y2 - y1 < 5 or x2 - x1 < 5:
        return None
    return int(y1), int(x1), int(y2), int(x2)


def inspect_photo_with_gemma(gemini, model: str, image_bytes: bytes, *, temperature: float = 0.1, provider_name: str = "Gemini vision") -> dict[str, Any]:
    if not image_bytes:
        raise ValueError("The uploaded image is empty.")
    send_bytes, send_mime = normalize_for_gemma(image_bytes, None)  # raises ValueError if not an image
    started = time.perf_counter()
    data = gemini.generate_json(
        model=model,
        prompt=PROMPT,
        response_schema=SCHEMA,
        temperature=temperature,
        max_output_tokens=1200,
        image_parts=[(send_bytes, send_mime)],
        task_name="Photo Inspector",
        request_timeout_sec=15,
        max_attempts=1,
        fast_vision=True,
        max_vision_models=2,
    )
    # GeminiService can silently move to another available vision model after
    # a timeout/quota response; show the model that actually returned JSON.
    actual_model = getattr(data, "model_used", model)
    inference_ms = round((time.perf_counter() - started) * 1000)

    image = Image.open(io.BytesIO(send_bytes)).convert("RGB")
    if max(image.size) > OUT_MAX_SIDE:
        image.thumbnail((OUT_MAX_SIDE, OUT_MAX_SIDE), Image.LANCZOS)
    w, h = image.size
    draw = ImageDraw.Draw(image)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", max(12, w // 70))
    except OSError:
        font = ImageFont.load_default()

    detections: list[dict[str, Any]] = []
    raw_defects = [] if data.get("is_pcb") is False else (data.get("defects") or [])
    for item in raw_defects[:4]:
        box = _clamp_box(item.get("box_2d") or [])
        if box is None:
            continue
        y1, x1, y2, x2 = box
        label = str(item.get("label") or "other")
        if label not in CLASSES:
            label = "other"
        try:
            conf = max(0.0, min(1.0, float(item.get("confidence", 0.5))))
        except (TypeError, ValueError):
            conf = 0.5
        px = (round(x1 * w / 1000, 1), round(y1 * h / 1000, 1), round(x2 * w / 1000, 1), round(y2 * h / 1000, 1))
        detections.append({
            "id": len(detections) + 1,
            "class_name": label,
            "confidence": round(conf, 4),
            "bbox": {"x1": px[0], "y1": px[1], "x2": px[2], "y2": px[3]},
            "description": str(item.get("description") or "The model did not return a detailed description; review the outlined region manually."),
            "visual_evidence": str(item.get("visual_evidence") or "No separate visual evidence text was returned for this region."),
            "possible_impact": str(item.get("possible_impact") or "The practical impact is uncertain from this photo alone."),
            "recommended_action": str(item.get("recommended_action") or "Inspect the marked region under magnification before rework."),
            "verification_step": str(item.get("verification_step") or "Confirm the suspected feature with an appropriate visual or electrical check."),
        })
        draw.rectangle(px, outline=(255, 40, 40), width=max(2, w // 400))
        text = f"{label} {conf:.0%}"
        draw.rectangle([px[0], max(0, px[1] - font.size - 4), px[0] + len(text) * font.size * 0.62, px[1]], fill=(255, 40, 40))
        draw.text((px[0] + 2, max(0, px[1] - font.size - 3)), text, fill="white", font=font)

    out = io.BytesIO()
    image.save(out, format="JPEG", quality=88, optimize=True)
    return {
        "model_name": f"{provider_name} · {actual_model} (single call; scores are model-reported)",
        "model_weights": actual_model,
        "image_width": w,
        "image_height": h,
        "inference_ms": inference_ms,
        "is_pcb": data.get("is_pcb") if isinstance(data.get("is_pcb"), bool) else None,
        "summary": str(data.get("summary") or (
            f"The image contains {len(detections)} suspected finding(s) for human review. Photo evidence alone is not a confirmed diagnosis."
            if detections else
            "No clear visual defect was identified. This photo review cannot confirm hidden-layer integrity or electrical continuity."
            if data.get("is_pcb") is True else
            "The model did not confirm that this is a PCB image. No defect conclusion can be drawn."
        )),
        "detections": detections,
        "annotated_image_base64": base64.b64encode(out.getvalue()).decode("ascii"),
    }
