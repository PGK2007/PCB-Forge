from unittest.mock import Mock, patch

from app.openai_photo_inspect import OpenAIVisionService


def test_openai_vision_sends_inline_image_and_parses_report():
    response = Mock(ok=True)
    response.json.return_value = {"output": [{"type": "message", "content": [{
        "type": "output_text", "text": '{"is_pcb":true,"summary":"Review","defects":[]}',
    }]}]}

    with patch("app.openai_photo_inspect.requests.post", return_value=response) as post:
        result = OpenAIVisionService("secret-test-key").generate_json(
            model="gpt-4.1-mini", prompt="Return JSON", image_parts=[(b"jpeg-bytes", "image/jpeg")],
        )

    assert result.model_used == "gpt-4.1-mini"
    assert result["is_pcb"] is True
    args = post.call_args.kwargs
    assert args["timeout"] == 25
    assert args["headers"]["Authorization"] == "Bearer secret-test-key"
    assert args["json"]["store"] is False
    assert args["json"]["input"][0]["content"][1]["image_url"].startswith("data:image/jpeg;base64,")
