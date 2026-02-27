import { useState } from 'react'
import ArticleCard from './ArticleCard'

function BookmarksFeed({ bookmarks, onRemoveBookmark, onAddTag, onRemoveTag }) {
  const [filterTag, setFilterTag] = useState(null)

  // Get all unique tags
  const allTags = Array.from(
    new Set(
      bookmarks
        .flatMap(b => b.tags || [])
        .map(tag => JSON.stringify(tag))
    )
  ).map(t => JSON.parse(t))

  // Filter bookmarks by selected tag
  const filteredBookmarks = filterTag
    ? bookmarks.filter(b => b.tags?.some(t => t.id === filterTag))
    : bookmarks

  if (bookmarks.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">🔖</div>
        <h3>No Bookmarks Yet</h3>
        <p>Save articles from the Daily Digest to view them here!</p>
      </div>
    )
  }

  return (
    <div style={{ marginTop: '2rem' }}>
      {allTags.length > 0 && (
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>Filter by Tag</h3>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              className={`btn btn-small ${!filterTag ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilterTag(null)}
            >
              All ({bookmarks.length})
            </button>
            {allTags.map((tag) => {
              const count = bookmarks.filter(b => b.tags?.some(t => t.id === tag.id)).length
              return (
                <button
                  key={tag.id}
                  className={`btn btn-small ${filterTag === tag.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFilterTag(tag.id)}
                >
                  {tag.name} ({count})
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="articles-container">
        {filteredBookmarks.length > 0 ? (
          filteredBookmarks.map((bookmark) => (
            <div key={bookmark.id}>
              <ArticleCard
                article={bookmark}
                isBookmarked={true}
                onToggleBookmark={() => onRemoveBookmark(bookmark.articleId)}
                onAddTag={(tagName) => onAddTag(bookmark.articleId, tagName)}
              />
              {bookmark.tags && bookmark.tags.length > 0 && (
                <div style={{ marginTop: '0.5rem', marginLeft: '1.5rem' }}>
                  <div className="article-tags">
                    {bookmark.tags.map((tag) => (
                      <span key={tag.id} className="tag">
                        {tag.name}
                        <button
                          onClick={() => onRemoveTag(tag.id)}
                          title="Remove tag"
                          aria-label={`Remove ${tag.name}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        ) : (
          <p style={{ color: '#8b949e', textAlign: 'center', padding: '2rem' }}>
            No bookmarks with this tag.
          </p>
        )}
      </div>
    </div>
  )
}

export default BookmarksFeed
