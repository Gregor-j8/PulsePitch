import json
import urllib.error
import urllib.request

from fastapi import APIRouter, HTTPException
from pydantic import ValidationError

from . import settings
from .rules import find_rule_problems, group_teams
from .prompt import SYSTEM_PROMPT, build_user_prompt
from .schemas import GeneratePlayRequest, GeneratePlayResponse, PlayScript

router = APIRouter()


def _request_play_script(user_prompt: str) -> PlayScript:
    body = {
        "model": settings.MODEL,
        "stream": False,
        "format": PlayScript.model_json_schema(),
        "options": {"temperature": settings.TEMPERATURE, "num_ctx": settings.NUM_CTX},
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
    }
    ollama_request = urllib.request.Request(
        f"{settings.OLLAMA_URL}/api/chat",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(ollama_request, timeout=settings.REQUEST_TIMEOUT_SECONDS) as response:
        payload = json.load(response)
    return PlayScript.model_validate_json(payload["message"]["content"])


@router.post("/generate_play", response_model=GeneratePlayResponse)
def generate_play(request: GeneratePlayRequest) -> GeneratePlayResponse:
    if settings.TEMPERATURE is None or settings.NUM_CTX is None:
        raise HTTPException(500, detail={"message": "Set TEMPERATURE and NUM_CTX in AI/play_generator/settings.py"})
    if not request.players:
        raise HTTPException(400, detail={"message": "The formation has no players"})

    user_prompt = build_user_prompt(request, group_teams(request.players))

    try:
        script = _request_play_script(user_prompt)
    except TimeoutError:
        raise HTTPException(504, detail={"message": f"Ollama took longer than {settings.REQUEST_TIMEOUT_SECONDS}s"})
    except urllib.error.URLError as error:
        raise HTTPException(502, detail={"message": f"Could not reach Ollama at {settings.OLLAMA_URL}: {error.reason}"})
    except ValidationError as error:
        raise HTTPException(502, detail={"message": "The model's answer did not match the play format", "problems": [str(error)]})

    problems = find_rule_problems(script, request.players)
    if problems:
        raise HTTPException(422, detail={
            "message": "The model's play breaks the rules. Try again or reword the idea.",
            "problems": problems,
            "script": script.model_dump(),
        })

    return GeneratePlayResponse(script=script)
