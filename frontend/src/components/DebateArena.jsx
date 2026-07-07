import { useState, useEffect } from "react"
import ArgumentCard from "./ArgumentCard"
import ScorePanel from "./ScorePanel"

const API = "http://localhost:8000"

export default function DebateArena({ topic, userPosition, onReset }) {
  const [aiResponse, setAiResponse] = useState(null)
  const [userScore, setUserScore] = useState(null)
  const [aiScore, setAiScore] = useState(null)
  const [fallacies, setFallacies] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => { runRound() }, [])

  async function runRound() {
    setLoading(true); setError(null)
    try {
      const debateRes = await fetch(`${API}/debate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, user_position: userPosition, round_number: 1 }),
      })
      const debateData = await debateRes.json()
      if (!debateData.success) throw new Error("Debate API failed")
      setAiResponse(debateData.data)

      const aiText = debateData.data.arguments.map(a => `${a.claim}. ${a.evidence}`).join(" ")

      const [uRes, aRes, fRes] = await Promise.all([
        fetch(`${API}/score`, { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ argument: userPosition, topic }) }),
        fetch(`${API}/score`, { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ argument: aiText, topic }) }),
        fetch(`${API}/fallacy`, { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ argument: userPosition }) }),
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

  function speakAI() {
    if (!aiResponse) return
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return }
    const text = `${aiResponse.stance}. ${aiResponse.arguments.map(a => a.claim + ". " + a.evidence).join(". ")}. ${aiResponse.closing}`
    const utt = new SpeechSynthesisUtterance(text)
    utt.rate = 0.92; utt.pitch = 0.85
    const voices = window.speechSynthesis.getVoices()
    const deep = voices.find(v => v.name.includes("Daniel") || v.name.includes("Google UK") || v.name.includes("Male"))
    if (deep) utt.voice = deep
    utt.onstart = () => setSpeaking(true)
    utt.onend = () => setSpeaking(false)
    window.speechSynthesis.speak(utt)
  }

  return (
    <>
      <div className="arena-bg" />
      <div className="arena-page">
        <header className="arena-header">
          <span className="header-logo">⚖️ CourtRoom AI</span>
          <span className="header-center">"{topic}"</span>
          <button className="new-case-btn" onClick={onReset}>← New Case</button>
        </header>

        <div className="arena-body">
          {/* LEFT — debate content */}
          <div className="debate-panel">
            {loading && (
              <div className="loading-wrap">
                <div className="gavel-icon">🔨</div>
                <p className="loading-text">The opposition is preparing its case...</p>
                <p className="loading-sub">Order in the court</p>
              </div>
            )}

            {error && (
              <div className="loading-wrap">
                <p style={{color:"#e74c3c"}}>Error: {error}</p>
                <button className="new-case-btn" onClick={runRound}>Retry</button>
              </div>
            )}

            {!loading && !error && aiResponse && (
              <>
                <div className="debate-header">
                  <span className="debate-topic-label">Topic in Debate</span>
                  <p className="debate-topic-text">{topic}</p>
                </div>

                <div className="sides-grid">
                  {/* User side */}
                  <div className="side-col">
                    <span className="side-label user-label">Your Argument</span>
                    <div className="card user-card">
                      <p className="card-text">{userPosition}</p>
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

                  {/* AI side */}
                  <div className="side-col">
                    <span className="side-label ai-label">AI Opposition</span>
                    <div className="card ai-card">
                      <div className="card-header">
                        <p className="stance-text">{aiResponse.stance}</p>
                        <button className={`speak-btn ${speaking ? "speaking" : ""}`} onClick={speakAI}>
                          {speaking ? "⏹" : "🔊"}
                        </button>
                      </div>
                    </div>
                    <div className="args-list">
                      {aiResponse.arguments.map((arg, i) => <ArgumentCard key={i} index={i+1} argument={arg} />)}
                    </div>
                    <div className="closing-card">
                      <span className="closing-label">Closing Statement</span>
                      <p className="closing-text">{aiResponse.closing}</p>
                    </div>
                    {aiScore && <ScorePanel scores={aiScore} side="ai" />}
                  </div>
                </div>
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