export default function ScorePanel({ scores, side }) {
    const metrics = [
      { key: "logic", label: "Logic" },
      { key: "evidence", label: "Evidence" },
      { key: "relevance", label: "Relevance" },
    ]
    return (
      <div className="score-panel">
        <span className="score-label">Argument Score</span>
        <div className={`score-big ${side === "user" ? "user-score" : "ai-score"}`}>
          {scores.overall}<span>/10</span>
        </div>
        <div className="score-rows">
          {metrics.map(m => (
            <div key={m.key} className="score-row">
              <span className="score-metric">{m.label}</span>
              <div className="bar-track">
                <div className={side === "user" ? "bar-fill-user" : "bar-fill-ai"} style={{ width: `${scores[m.key] * 10}%` }} />
              </div>
              <span className="score-val">{scores[m.key]}</span>
            </div>
          ))}
        </div>
        {scores.feedback && <p className="score-feedback">{scores.feedback}</p>}
      </div>
    )
  }
  