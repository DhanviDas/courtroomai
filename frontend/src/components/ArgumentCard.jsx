export default function ArgumentCard({ index, argument }) {
    return (
      <div className="arg-card">
        <div className="arg-num">{index}</div>
        <div>
          <p className="arg-claim">{argument.claim}</p>
          <p className="arg-evidence">{argument.evidence}</p>
          <p className="arg-impl">→ {argument.implication}</p>
        </div>
      </div>
    )
  }
  