import { useState, useEffect } from 'react'
import InterestManager from './components/InterestManager'
import DailyDigest from './components/DailyDigest'
import BookmarksFeed from './components/BookmarksFeed'

function App() {
  const [currentTab, setCurrentTab] = useState('digest')
  const [interests, setInterests] = useState([])
  const [articles, setArticles] = useState([])
  const [bookmarks, setBookmarks] = useState([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const [statusMessage, setStatusMessage] = useState(null)
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

  // Fetch interests on mount
  useEffect(() => {
    fetchInterests()
    fetchBookmarks()
  }, [])

  // Fetch articles when interests change
  useEffect(() => {
    if (interests.length > 0) {
      fetchArticles()
    }
  }, [interests])

  const fetchInterests = async () => {
    try {
      setError(null)
      const response = await fetch('/api/interests')
      if (!response.ok) throw new Error('Failed to fetch interests')
      const data = await response.json()
      setInterests(data)
    } catch (err) {
      setError(err.message)
      console.error(err)
    }
  }

  const fetchArticles = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch('/api/articles')
      if (!response.ok) throw new Error('Failed to fetch articles')
      const data = await response.json()
      setArticles(data)
    } catch (err) {
      setError(err.message)
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchBookmarks = async () => {
    try {
      const response = await fetch('/api/bookmarks')
      if (!response.ok) throw new Error('Failed to fetch bookmarks')
      const data = await response.json()
      setBookmarks(data)
    } catch (err) {
      console.error(err)
    }
  }

  const addInterest = async (name) => {
    try {
      setError(null)
      const response = await fetch('/api/interests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      })
      if (!response.ok) throw new Error('Failed to add interest')
      const newInterest = await response.json()
      setInterests(prev => [...prev, newInterest])

      // Interest article ingestion runs in the background; poll briefly to surface results.
      ;(async () => {
        await sleep(1500)
        await fetchArticles()
        await sleep(2500)
        await fetchArticles()
      })()
    } catch (err) {
      setError(err.message)
      console.error(err)
    }
  }

  const removeInterest = async (id) => {
    try {
      setError(null)
      const response = await fetch(`/api/interests/${id}`, {
        method: 'DELETE'
      })
      if (!response.ok) throw new Error('Failed to remove interest')
      setInterests(prev => prev.filter(i => i.id !== id))
      await fetchArticles()
    } catch (err) {
      setError(err.message)
      console.error(err)
    }
  }

  const toggleBookmark = async (articleId) => {
    try {
      setError(null)
      const isBookmarked = bookmarks.some(b => b.articleId === articleId)
      
      if (isBookmarked) {
        const response = await fetch(`/api/bookmarks/${articleId}`, {
          method: 'DELETE'
        })
        if (!response.ok) throw new Error('Failed to remove bookmark')
        await fetchBookmarks()
      } else {
        const response = await fetch('/api/bookmarks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ articleId })
        })
        if (!response.ok) throw new Error('Failed to add bookmark')
        await fetchBookmarks()
      }
    } catch (err) {
      setError(err.message)
      console.error(err)
    }
  }

  const addTag = async (articleId, tagName) => {
    try {
      setError(null)
      const response = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId, tagName })
      })
      if (!response.ok) throw new Error('Failed to add tag')
      // Refetch bookmarks to get updated tags
      await fetchBookmarks()
    } catch (err) {
      setError(err.message)
      console.error(err)
    }
  }

  const refreshNews = async () => {
    if (interests.length === 0) {
      setError('Add at least one interest before refreshing news')
      return
    }
    try {
      setRefreshing(true)
      setError(null)
      setStatusMessage(null)
      const response = await fetch('/api/articles/refresh', {
        method: 'POST'
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(result.error || 'Failed to refresh articles')
      }
      await fetchArticles()
      setStatusMessage(`Refresh complete: ${result.succeeded}/${result.total} interests updated`)
    } catch (err) {
      setError(err.message)
      console.error(err)
    } finally {
      setRefreshing(false)
    }
  }

  const removeTag = async (tagId) => {
    try {
      setError(null)
      const response = await fetch(`/api/tags/${tagId}`, {
        method: 'DELETE'
      })
      if (!response.ok) throw new Error('Failed to remove tag')
      // Refetch bookmarks to get updated tags
      await fetchBookmarks()
    } catch (err) {
      setError(err.message)
      console.error(err)
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <h1>📰 Ricky's News Hub</h1>
          <nav className="nav-tabs">
            <button
              className={currentTab === 'digest' ? 'active' : ''}
              onClick={() => setCurrentTab('digest')}
            >
              Daily Digest
            </button>
            <button
              className={currentTab === 'bookmarks' ? 'active' : ''}
              onClick={() => setCurrentTab('bookmarks')}
            >
              Bookmarks
            </button>
            <button
              className="btn btn-secondary btn-small"
              onClick={refreshNews}
              disabled={refreshing || loading || interests.length === 0}
              title={interests.length === 0 ? 'Add at least one interest to refresh news' : 'Fetch latest news for all interests'}
            >
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </nav>
        </div>
      </header>

      <div className="container">
        {error && (
          <div style={{ 
            backgroundColor: 'rgba(248, 81, 73, 0.1)', 
            color: '#f85149', 
            padding: '1rem', 
            borderRadius: '6px', 
            marginBottom: '1rem'
          }}>
            {error}
          </div>
        )}
        {statusMessage && (
          <div style={{
            backgroundColor: 'rgba(63, 185, 80, 0.1)',
            color: '#3fb950',
            padding: '1rem',
            borderRadius: '6px',
            marginBottom: '1rem'
          }}>
            {statusMessage}
          </div>
        )}

        <InterestManager
          interests={interests}
          onAdd={addInterest}
          onRemove={removeInterest}
        />

        {currentTab === 'digest' ? (
          <DailyDigest
            articles={articles}
            bookmarks={bookmarks}
            loading={loading}
            onToggleBookmark={toggleBookmark}
            onAddTag={addTag}
          />
        ) : (
          <BookmarksFeed
            bookmarks={bookmarks}
            onRemoveBookmark={toggleBookmark}
            onAddTag={addTag}
            onRemoveTag={removeTag}
          />
        )}
      </div>
    </div>
  )
}

export default App
