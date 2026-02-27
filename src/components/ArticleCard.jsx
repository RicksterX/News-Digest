import { useState } from 'react'

function ArticleCard({ article, isBookmarked, onToggleBookmark, onAddTag }) {
  const [showTagInput, setShowTagInput] = useState(false)
  const [tagInput, setTagInput] = useState('')

  const handleAddTag = () => {
    if (tagInput.trim()) {
      onAddTag(tagInput.trim())
      setTagInput('')
      setShowTagInput(false)
    }
  }

  const articleDate = new Date(article.publishedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

  return (
    <article className="article-card">
      <div className="article-header">
        <div className="article-header-content">
          <h3 className="article-title">{article.title}</h3>
          <div className="article-meta">
            <span>{article.source}</span>
            <span>•</span>
            <span>{articleDate}</span>
          </div>
        </div>
      </div>

      <p className="article-description">{article.description}</p>

      <div className="article-actions">
        <button
          className={`article-action-btn ${isBookmarked ? 'bookmarked' : ''}`}
          onClick={onToggleBookmark}
        >
          {isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}
        </button>

        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="article-action-btn"
          style={{ textDecoration: 'none' }}
        >
          Read Full Article →
        </a>
      </div>

      {article.tags && article.tags.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <div className="article-tags">
            {article.tags.map((tag) => (
              <span key={tag.id} className="tag">
                {tag.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </article>
  )
}

export default ArticleCard
