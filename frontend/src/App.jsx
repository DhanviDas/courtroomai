import { useState, useEffect } from "react"
import DebateArena from "./components/DebateArena"
import "./App.css"

const TOPICS = [
  "Social media does more harm than good",
  "AI will replace human creativity",
  "Nuclear energy is the future",
  "Remote work kills company culture",
  "Free speech should have limits",
]

export default function App() {
  const [topic, setTopic] = useState("")
  const [position, setPosition] = useState("")
  const [page, setPage] = useState("landing") // "landing" | "exiting" | "arena"
  const [modalOpen, setModalOpen] = useState(false)
  const [recording, setRecording] = useState(false)

  function handleEnter() {
    if (!topic.trim() || !position.trim()) return
    setModalOpen(false)
    // trigger exit animation on landing, then switch to arena
    setPage("exiting")
    setTimeout(() => setPage("arena"), 460)
  }

  function handleReset() {
    setPage("exiting")
    setTimeout(() => {
      setTopic("")
      setPosition("")
      setPage("landing")
    }, 460)
  }

  function startMic() {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      alert("Speech recognition not supported. Try Chrome.")
      return
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.lang = "en-US"
    rec.continuous = false
    rec.interimResults = false
    rec.onstart = () => setRecording(true)
    rec.onresult = (e) => {
      const t = e.results[0][0].transcript
      setPosition(prev => prev ? prev + " " + t : t)
    }
    rec.onend = () => setRecording(false)
    rec.onerror = () => setRecording(false)
    rec.start()
  }

  function handleTopicClick(t) {
    setTopic(t)
    setModalOpen(true)
  }

  if (page === "arena") {
    return (
      <div className="page-enter">
        <DebateArena topic={topic} userPosition={position} onReset={handleReset} />
      </div>
    )
  }

  return (
    <>
      <div className={page === "exiting" ? "page-exit" : "page-enter"}>
        <div className="landing">
          <div className="landing-bg" />

          {/* LEFT */}
          <div className="landing-left">
            <p className="site-label">AI Debate Arena</p>

            <h1 className="landing-title">
              <span className="title-line1">COURTROOM</span>
              <span className="title-line2">AI</span>
            </h1>

            <p className="landing-tagline">State your case &mdash; we will destroy it</p>

            <button className="get-started-btn" onClick={() => setModalOpen(true)}>
              Get Started
            </button>

            <div style={{ marginTop: "2.5rem" }}>
              <p className="topics-label" style={{ fontSize:"9px", letterSpacing:"0.2em", textTransform:"uppercase", color:"rgba(253,248,236,0.22)", marginBottom:"0.6rem" }}>
                Or pick a topic
              </p>
              <div style={{ display:"flex", flexWrap:"wrap", gap:"0.4rem" }}>
                {TOPICS.map(t => (
                  <button key={t} className="topic-chip" style={{
                    background:"rgba(0,0,0,0.25)", border:"1px solid rgba(255,255,255,0.09)",
                    borderRadius:"2px", padding:"0.3rem 0.7rem", color:"rgba(253,248,236,0.5)",
                    fontSize:"0.72rem", cursor:"pointer", fontFamily:"Inter, sans-serif",
                    transition:"all 0.15s"
                  }}
                  onMouseEnter={e => { e.target.style.borderColor="#c9a84c"; e.target.style.color="#c9a84c" }}
                  onMouseLeave={e => { e.target.style.borderColor="rgba(255,255,255,0.09)"; e.target.style.color="rgba(253,248,236,0.5)" }}
                  onClick={() => handleTopicClick(t)}>{t}</button>
                ))}
              </div>
            </div>
          </div>


        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModalOpen(false)}>
          <div className="modal-card">
            <p className="modal-title">State Your Case</p>
            <p className="modal-sub">The AI will argue the opposing side — logically and relentlessly.</p>

            <div className="field">
              <label className="field-label">Topic</label>
              <input
                className="field-input"
                placeholder="e.g. Social media does more harm than good"
                value={topic}
                onChange={e => setTopic(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label">Your Argument</label>
              <div className="input-wrap">
                <textarea
                  className="field-textarea"
                  placeholder="State your position clearly..."
                  value={position}
                  onChange={e => setPosition(e.target.value)}
                  rows={4}
                  style={{ paddingBottom: "2.75rem" }}
                />
                <button className={`mic-btn ${recording ? "recording" : ""}`} onClick={startMic}>
                  {recording ? "⏹" : "🎤"}
                </button>
              </div>
            </div>

            <div className="modal-actions">
              <button className="cancel-btn" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="submit-btn" onClick={handleEnter} disabled={!topic.trim() || !position.trim()}>
                Begin Debate
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}