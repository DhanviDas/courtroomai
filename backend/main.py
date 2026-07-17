import os
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
from groq import Groq
from dotenv import load_dotenv
from prompts import DEVIL_ADVOCATE_SYSTEM, SCORER_SYSTEM, FALLACY_SYSTEM, VERDICT_SYSTEM
from database import init_db, save_debate, save_round, get_debate_history

load_dotenv()

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

app = FastAPI(title="CourtRoom AI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()


# ── Request models ───────────────────────────────────────────────────────────

class DebateRequest(BaseModel):
    topic: str
    user_position: str
    round_number: int = 1
    debate_id: Optional[int] = None
    history: Optional[List[dict]] = []

class ScoreRequest(BaseModel):
    argument: str
    topic: str

class FallacyRequest(BaseModel):
    argument: str

class VerdictRequest(BaseModel):
    topic: str
    rounds: List[dict]


# ── Helpers ──────────────────────────────────────────────────────────────────

def call_groq(system: str, user_message: str) -> dict:
    response = client.chat.completions.create(
    model="llama-3.1-8b-instant",
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user_message},
        ],
        temperature=0.7,
        max_tokens=1024,
        response_format={"type": "json_object"},
    )
    raw = response.choices[0].message.content.strip()
    return json.loads(raw)


# ── Routes ───────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "CourtRoom AI is running"}


@app.post("/debate")
async def debate(req: DebateRequest):
    try:
        # Build context from previous rounds
        history_context = ""
        if req.history:
            history_context = "\n\nPrevious rounds:\n"
            for i, r in enumerate(req.history):
                history_context += f"Round {i+1} — User: {r['user']}\nAI: {r['ai_stance']}\n"

        user_message = (
            f"Topic: {req.topic}\n"
            f"User's position this round: {req.user_position}\n"
            f"Debate round: {req.round_number}"
            f"{history_context}\n\n"
            "Argue the opposing side. If this is not round 1, directly rebut the user's latest point."
        )
        result = call_groq(DEVIL_ADVOCATE_SYSTEM, user_message)

        # Save to DB
        debate_id = req.debate_id
        if not debate_id:
            debate_id = save_debate(req.topic)
        save_round(debate_id, req.round_number, req.user_position, json.dumps(result))

        return {"success": True, "data": result, "debate_id": debate_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/score")
async def score(req: ScoreRequest):
    try:
        user_message = f"Topic: {req.topic}\n\nArgument to score:\n{req.argument}"
        result = call_groq(SCORER_SYSTEM, user_message)
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/fallacy")
async def detect_fallacy(req: FallacyRequest):
    try:
        result = call_groq(FALLACY_SYSTEM, req.argument)
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/verdict")
async def verdict(req: VerdictRequest):
    try:
        rounds_text = ""
        for i, r in enumerate(req.rounds):
            rounds_text += f"\nRound {i+1}:\nUser argued: {r['user']}\nAI argued: {r['ai_stance']}\n"

        user_message = f"Topic: {req.topic}\n\nDebate transcript:{rounds_text}"
        result = call_groq(VERDICT_SYSTEM, user_message)
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/history")
async def history():
    try:
        debates = get_debate_history()
        return {"success": True, "data": debates}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))