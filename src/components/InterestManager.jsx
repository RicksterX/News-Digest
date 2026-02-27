import { useState } from 'react'

function InterestManager({ interests, onAdd, onRemove }) {
  const [inputValue, setInputValue] = useState('')
  const [isAdding, setIsAdding] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!inputValue.trim()) return

    setIsAdding(true)
    try {
      await onAdd(inputValue.trim())
      setInputValue('')
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <section className="interests-section">
      <div className="interests-header">
        <h2>My Interests</h2>
      </div>

      <form onSubmit={handleSubmit} style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
            <label htmlFor="interest-input" className="form-label">
              Add New Interest
            </label>
            <input
              id="interest-input"
              type="text"
              className="form-input"
              placeholder="e.g., Technology, Sports, Health"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isAdding}
              style={{ maxWidth: 'none' }}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isAdding || !inputValue.trim()}
          >
            {isAdding ? 'Adding...' : 'Add Interest'}
          </button>
        </div>
      </form>

      {interests.length > 0 ? (
        <div className="interests-grid">
          {interests.map((interest) => (
            <div key={interest.id} className="interest-tag">
              <span className="interest-tag-name">{interest.name}</span>
              <button
                onClick={() => onRemove(interest.id)}
                title="Remove interest"
                aria-label={`Remove ${interest.name}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p style={{ color: '#8b949e' }}>
          No interests yet. Add one to get started!
        </p>
      )}
    </section>
  )
}

export default InterestManager
