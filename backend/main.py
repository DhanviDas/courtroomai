import os
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv
from prompts import DEVIL_ADVOCATE_SYSTEM, SCORER_SYSTEM, FALLACY_SYSTEM

load_dotenv()

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

app = FastAPI(title="CourtRoom AI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request models ───────────────────────────────────────────────────────────

class DebateRequest(BaseModel):
    topic: str
    user_position: str
    round_number: int = 1

class ScoreRequest(BaseModel):
    argument: str
    topic: str

class FallacyRequest(BaseModel):
    argument: str


# ── Helpers ──────────────────────────────────────────────────────────────────

def call_groq(system: str, user_message: str) -> dict:
    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user_message},
        ],
        temperature=0.7,
        max_tokens=1024,
    )
    raw = response.choices[0].message.content.strip()
    # Strip markdown code fences
    if "```" in raw:
        parts = raw.split("```")
        for part in parts:
            part = part.strip()
            if part.startswith("json"):
                part = part[4:].strip()
            try:
                return json.loads(part)
            except:
                continue
    # Try parsing directly
    try:
        return json.loads(raw)
    except:
        # Find JSON object within the text
        start = raw.find("{")
        end = raw.rfind("}") + 1
        if start != -1 and end > start:
            return json.loads(raw[start:end])
        raise ValueError(f"No valid JSON found in response: {raw[:200]}")


# ── Routes ───────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "CourtRoom AI is running"}


@app.post("/debate")
async def debate(req: DebateRequest):
    try:
        user_message = (
            f"Topic: {req.topic}\n"
            f"User's position: {req.user_position}\n"
            f"Debate round: {req.round_number}\n\n"
            "Argue the opposing side."
        )
        result = call_groq(DEVIL_ADVOCATE_SYSTEM, user_message)
        return {"success": True, "data": result}
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Failed to parse response as JSON")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/score")
async def score(req: ScoreRequest):
    try:
        user_message = f"Topic: {req.topic}\n\nArgument to score:\n{req.argument}"
        result = call_groq(SCORER_SYSTEM, user_message)
        return {"success": True, "data": result}
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Failed to parse response as JSON")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/fallacy")
async def detect_fallacy(req: FallacyRequest):
    try:
        result = call_groq(FALLACY_SYSTEM, req.argument)
        return {"success": True, "data": result}
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Failed to parse response as JSON")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    