import { useState } from 'react'
import ArticleCard from './ArticleCard'

function DailyDigest({ articles, bookmarks, loading, onToggleBookmark, onAddTag }) {
  const [selectedTags, setSelectedTags] = useState({})
  const [newTagInputs, setNewTagInputs] = useState({})

  const handleAddTag = (articleId) => {
    const tagName = newTagInputs[articleId]?.trim()
    if (tagName) {
      onAddTag(articleId, tagName)
      setNewTagInputs({ ...newTagInputs, [articleId]: '' })
    }
  }

  const groupedArticles = articles.reduce((acc, article) => {
    const day = new Date(article.publishedAt).toLocaleDateString()
    if (!acc[day]) acc[day] = []
    acc[day].push(article)
    return acc
  }, {})

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#8b949e' }}>
        Loading articles...
      </div>
    )
  }

  if (articles.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">📭</div>
        <h3>No Articles Yet</h3>
        <p>Add interests above to get your personalized news feed!</p>
      </div>
    )
  }

  return (
    <div className="articles-container" style={{ marginTop: '2rem' }}>
      {Object.entries(groupedArticles)
        .sort(([dateA], [dateB]) => new Date(dateB) - new Date(dateA))
        .map(([day, dayArticles]) => (
          <div key={day}>
            <h3 style={{ marginTop: '2rem', marginBottom: '1rem', color: '#58a6ff' }}>
              {day === new Date().toLocaleDateString() ? 'Today' : day}
            </h3>
            {dayArticles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                isBookmarked={bookmarks.some(b => b.articleId === article.id)}
                onToggleBookmark={() => onToggleBookmark(article.id)}
                onAddTag={(tagName) => onAddTag(article.id, tagName)}
              />
            ))}
          </div>
        ))}
    </div>
  )
}

export default DailyDigest
