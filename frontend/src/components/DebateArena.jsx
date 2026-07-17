import { useState, useEffect } from "react"
import ArgumentCard from "./ArgumentCard"
import ScorePanel from "./ScorePanel"

const API = "http://localhost:8000"
const MAX_ROUNDS = 3

export default function DebateArena({ topic, userPosition, onReset }) {
  const [rounds, setRounds] = useState([])
  const [currentAI, setCurrentAI] = useState(null)
  const [userScore, setUserScore] = useState(null)
  const [aiScore, setAiScore] = useState(null)
  const [fallacies, setFallacies] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [speaking, setSpeaking] = useState(false)
  const [debateId, setDebateId] = useState(null)
  const [rebuttal, setRebuttal] = useState("")
  const [recording, setRecording] = useState(false)
  const [verdict, setVerdict] = useState(null)
  const [loadingVerdict, setLoadingVerdict] = useState(false)
  const [roundNumber, setRoundNumber] = useState(1)

  useEffect(() => { runRound(userPosition, 1, null, []) }, [])

  async function runRound(position, round, existingDebateId, history) {
    setLoading(true)
    setError(null)
    try {
      const debateRes = await fetch(`${API}/debate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          user_position: position,
          round_number: round,
          debate_id: existingDebateId,
          history,
        }),
      })
      const debateData = await debateRes.json()
      if (!debateData.success) throw new Error("Debate API failed")

      const aiResult = debateData.data
      const newDebateId = debateData.debate_id
      setDebateId(newDebateId)
      setCurrentAI(aiResult)

      const newRound = { user: position, ai_stance: aiResult.stance, aiData: aiResult }
      const updatedRounds = [...history, newRound]
      setRounds(updatedRounds)

      const aiText = aiResult.arguments.map(a => `${a.claim}. ${a.evidence}`).join(" ")
      const [uRes, aRes, fRes] = await Promise.all([
        fetch(`${API}/score`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ argument: position, topic }) }),
        fetch(`${API}/score`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ argument: aiText, topic }) }),
        fetch(`${API}/fallacy`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ argument: position }) }),
      ])

      const [uScore, aScore, fData] = await Promise.all([uRes.json(), aRes.json(), fRes.json()])
      if (uScore.success) setUserScore(uScore.data)
      if (aScore.success) setAiScore(aScore.data)
      if (fData.success) setFallacies(fData.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleRebuttal() {
    if (!rebuttal.trim()) return
    const nextRound = roundNumber + 1
    setRoundNumber(nextRound)
    setRebuttal("")
    setUserScore(null)
    setAiScore(null)
    setFallacies(null)
    await runRound(rebuttal, nextRound, debateId, rounds)
  }

  async function handleVerdict() {
    setLoadingVerdict(true)
    try {
      const res = await fetch(`${API}/verdict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, rounds }),
      })
      const data = await res.json()
      if (data.success) setVerdict(data.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingVerdict(false)
    }
  }

  function speakAI() {
    if (!currentAI) return
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return }
    const text = `${currentAI.stance}. ${currentAI.arguments.map(a => a.claim + ". " + a.evidence).join(". ")}. ${currentAI.closing}`
    const utt = new SpeechSynthesisUtterance(text)
    utt.rate = 0.92; utt.pitch = 0.85
    const voices = window.speechSynthesis.getVoices()
    const deep = voices.find(v => v.name.includes("Daniel") || v.name.includes("Google UK"))
    if (deep) utt.voice = deep
    utt.onstart = () => setSpeaking(true)
    utt.onend = () => setSpeaking(false)
    window.speechSynthesis.speak(utt)
  }

  function startMic() {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) return
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.lang = "en-US"; rec.continuous = false; rec.interimResults = false
    rec.onstart = () => setRecording(true)
    rec.onresult = (e) => setRebuttal(prev => prev ? prev + " " + e.results[0][0].transcript : e.results[0][0].transcript)
    rec.onend = () => setRecording(false)
    rec.onerror = () => setRecording(false)
    rec.start()
  }

  const canRebuttal = !loading && !verdict && roundNumber < MAX_ROUNDS
  const canVerdict = !loading && !verdict && rounds.length >= 1

  return (
    <>
      <div className="arena-bg" />
      <div className="arena-page">
        <header className="arena-header">
          <span className="header-logo">⚖️ CourtRoom AI</span>
          <span className="header-center">"{topic}" — Round {roundNumber}/{MAX_ROUNDS}</span>
          <button className="new-case-btn" onClick={onReset}>← New Case</button>
        </header>

        <div className="arena-body">
          <div className="debate-panel">

            {loading && (
              <div className="loading-wrap">
                <div className="gavel-icon">🔨</div>
                <p className="loading-text">
                  {roundNumber === 1 ? "The opposition is preparing its case..." : `Preparing round ${roundNumber} rebuttal...`}
                </p>
                <p className="loading-sub">Order in the court</p>
              </div>
            )}

            {error && (
              <div className="loading-wrap">
                <p style={{ color: "#e74c3c" }}>Error: {error}</p>
                <button className="new-case-btn" onClick={() => runRound(userPosition, 1, null, [])}>Retry</button>
              </div>
            )}

            {!loading && !error && currentAI && (
              <>
                <div className="debate-header">
                  <span className="debate-topic-label">Topic in Debate</span>
                  <p className="debate-topic-text">{topic}</p>
                </div>

                {/* Round history pills */}
                {rounds.length > 1 && (
                  <div className="round-pills">
                    {rounds.map((r, i) => (
                      <span key={i} className="round-pill">Round {i + 1}</span>
                    ))}
                  </div>
                )}

                <div className="sides-grid">
                  {/* USER SIDE */}
                  <div className="side-col">
                    <span className="side-label user-label">Your Argument</span>
                    <div className="card user-card">
                      <p className="card-text">{rounds[rounds.length - 1]?.user}</p>
                    </div>
                    {userScore && <ScorePanel scores={userScore} side="user" />}
                    {fallacies?.fallacies_found && (
                      <div className="fallacy-panel">
                        <p className="fallacy-title">⚠ Fallacies Detected</p>
                        {fallacies.fallacies.map((f, i) => (
                          <div key={i}>
                            <p className="fallacy-name">{f.name}</p>
                            <p className="fallacy-desc">{f.explanation}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* AI SIDE */}
                  <div className="side-col">
                    <span className="side-label ai-label">AI Opposition</span>
                    <div className="card ai-card">
                      <div className="card-header">
                        <p className="stance-text">{currentAI.stance}</p>
                        <button className={`speak-btn ${speaking ? "speaking" : ""}`} onClick={speakAI}>
                          {speaking ? "⏹" : "🔊"}
                        </button>
                      </div>
                    </div>
                    <div className="args-list">
                      {currentAI.arguments.map((arg, i) => <ArgumentCard key={i} index={i + 1} argument={arg} />)}
                    </div>
                    <div className="closing-card">
                      <span className="closing-label">Closing Statement</span>
                      <p className="closing-text">{currentAI.closing}</p>
                    </div>
                    {aiScore && <ScorePanel scores={aiScore} side="ai" />}
                  </div>
                </div>

                {/* Rebuttal input */}
                {canRebuttal && (
                  <div className="rebuttal-section">
                    <p className="rebuttal-label">Round {roundNumber + 1} — Your Rebuttal</p>
                    <div className="rebuttal-input-wrap">
                      <textarea
                        className="rebuttal-textarea"
                        placeholder="Counter the AI's argument..."
                        value={rebuttal}
                        onChange={e => setRebuttal(e.target.value)}
                        rows={3}
                      />
                      <button className={`mic-btn-rebuttal ${recording ? "recording" : ""}`} onClick={startMic}>
                        {recording ? "⏹" : "🎤"}
                      </button>
                    </div>
                    <div className="rebuttal-actions">
                      <button className="rebuttal-btn" onClick={handleRebuttal} disabled={!rebuttal.trim()}>
                        Submit Rebuttal →
                      </button>
                      {canVerdict && (
                        <button className="verdict-btn" onClick={handleVerdict} disabled={loadingVerdict}>
                          {loadingVerdict ? "Deliberating..." : "⚖️ Request Verdict"}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Final round — only show verdict button */}
                {!canRebuttal && !verdict && (
                  <div className="rebuttal-section">
                    <div className="rebuttal-actions">
                      <button className="verdict-btn" onClick={handleVerdict} disabled={loadingVerdict}>
                        {loadingVerdict ? "Deliberating..." : "⚖️ Request Final Verdict"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Verdict panel */}
                {verdict && (
                  <div className="verdict-panel">
                    <div className="verdict-header">
                      <span className="verdict-label">⚖️ Final Verdict</span>
                      <span className={`verdict-winner ${verdict.winner}`}>
                        {verdict.winner === "user" ? "You Win" : "AI Wins"} — {verdict.margin}
                      </span>
                    </div>
                    <p className="verdict-reasoning">{verdict.reasoning}</p>
                    <div className="verdict-breakdown">
                      <div className="verdict-col">
                        <span className="verdict-col-label">Your Strengths</span>
                        <p>{verdict.user_strengths}</p>
                      </div>
                      <div className="verdict-col">
                        <span className="verdict-col-label">Your Weaknesses</span>
                        <p>{verdict.user_weaknesses}</p>
                      </div>
                    </div>
                    <p className="verdict-closing">"{verdict.closing_statement}"</p>
                    <button className="new-case-btn" style={{marginTop:"1rem"}} onClick={onReset}>
                      Start New Case
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* RIGHT — Lady Justice */}
          <div className="arena-lady-panel">
            <img className="lady-img-arena" src="/lady1.png" alt="Lady Justice" />
          </div>
        </div>
      </div>
    </>
  )
}