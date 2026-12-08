"""Small Responses API adapter used only when Gemini photo inspection fails."""
from __future__ import annotations

import base64
from typing import Any

import requests

from .gemini_client import GeneratedJSON
from .utils import safe_json_loads


class OpenAIVisionService:
    def __init__(self, api_key: str, timeout_sec: int = 25):
        self.api_key = api_key
        self.timeout_sec = timeout_sec

    def generate_json(
        self,
        *,
        model: str,
        prompt: str,
        image_parts: list[tuple[bytes, str]] | None = None,
        max_output_tokens: int = 1200,
        **_kwargs: Any,
    ) -> GeneratedJSON:
        if not image_parts:
            raise ValueError("OpenAI Vision requires a PCB photo.")
        image_bytes, mime_type = image_parts[0]
        image_url = f"data:{mime_type};base64,{base64.b64encode(image_bytes).decode('ascii')}"
        response = requests.post(
            "https://api.openai.com/v1/responses",
            headers={"Authorization": f"Bearer {self.api_key}"},
            json={
                "model": model,
                "store": False,
                "max_output_tokens": max_output_tokens,
                "text": {"format": {"type": "json_object"}},
                "input": [{"role": "user", "content": [
                    {"type": "input_text", "text": f"{prompt}\nReturn valid JSON only."},
                    {"type": "input_image", "image_url": image_url, "detail": "high"},
                ]}],
            },
            timeout=self.timeout_sec,
        )
        if not response.ok:
            detail = response.text[:400].replace(self.api_key, "[redacted]")
            raise RuntimeError(f"OpenAI Vision request failed ({response.status_code}): {detail}")

        payload = response.json()
        texts = [
            part.get("text", "")
            for item in payload.get("output", [])
            if item.get("type") == "message"
            for part in item.get("content", [])
            if part.get("type") == "output_text"
        ]
        if not texts:
            raise RuntimeError("OpenAI Vision returned no inspection report.")
        data = safe_json_loads("\n".join(texts))
        if not isinstance(data.get("defects"), list):
            data["defects"] = []
        data["defects"] = [item for item in data["defects"] if isinstance(item, dict)]
        if not isinstance(data.get("is_pcb"), bool):
            data["is_pcb"] = None
        return GeneratedJSON(data, model)
