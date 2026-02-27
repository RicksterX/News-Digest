const express = require('express')
const cors = require('cors')
const path = require('path')
const fs = require('fs')
const sqlite3 = require('sqlite3').verbose()
const fetch = require('node-fetch')
require('dotenv').config()

const app = express()
app.use(cors())
app.use(express.json())

const DB_PATH = path.join(__dirname, 'data.sqlite')
const db = new sqlite3.Database(DB_PATH)
db.run('PRAGMA foreign_keys = ON')
const GUARDIAN_API_BASE_URL = (process.env.GUARDIAN_API_BASE_URL || 'https://content.guardianapis.com').replace(/\/+$/, '')

// Initialize database tables
db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS interests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      createdAt INTEGER
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      url TEXT NOT NULL UNIQUE,
      source TEXT,
      publishedAt INTEGER,
      interestId INTEGER,
      createdAt INTEGER,
      FOREIGN KEY (interestId) REFERENCES interests(id) ON DELETE CASCADE
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      articleId INTEGER NOT NULL UNIQUE,
      bookmarkedAt INTEGER,
      FOREIGN KEY (articleId) REFERENCES articles(id) ON DELETE CASCADE
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      articleId INTEGER NOT NULL,
      name TEXT NOT NULL,
      createdAt INTEGER,
      FOREIGN KEY (articleId) REFERENCES articles(id) ON DELETE CASCADE
    )`
  )
})

// Helper function to fetch articles from Guardian API
async function fetchArticlesFromGuardian(interestId, query, options = {}) {
  const guardianApiKey = process.env.GUARDIAN_API_KEY
  const timeoutMs = options.timeoutMs || 15000
  console.log(
    `[Guardian] Starting fetch for: "${query}" (key: ${guardianApiKey ? 'SET' : 'NOT SET'}, baseUrl: ${GUARDIAN_API_BASE_URL})`
  )
  
  if (!guardianApiKey) {
    console.warn('[Guardian] GUARDIAN_API_KEY not set. Get a free key at https://open-platform.theguardian.com/documentation/')
    return false
  }

  try {
    const searchQuery = encodeURIComponent(query)
    const url = `${GUARDIAN_API_BASE_URL}/search?q=${searchQuery}&page-size=20&api-key=${guardianApiKey}`
    
    console.log(`[Guardian] Fetching from: ${url.substring(0, 80)}...`)
    
    // Apply request timeout to avoid hanging refresh actions.
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
    
    const response = await fetch(url, { signal: controller.signal })
    clearTimeout(timeoutId)
    
    console.log(`[Guardian] Response status: ${response.status} ${response.statusText}`)
    
    if (!response.ok) {
      throw new Error(`Guardian API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    console.log(`[Guardian] Response data:`, { status: data.response?.status, resultCount: data.response?.results?.length })
    
    if (data.response?.status !== 'ok') {
      throw new Error(`Guardian API error: ${data.response?.message || 'Unknown error'}`)
    }

    const now = Date.now()
    const articles = data.response?.results || []

    articles.forEach((article) => {
      if (article.webTitle && article.webUrl) {
        db.run(
          `INSERT OR IGNORE INTO articles 
           (title, description, url, source, publishedAt, interestId, createdAt) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            article.webTitle,
            article.trailText || 'No description available',
            article.webUrl,
            article.sectionName || 'The Guardian',
            article.webPublicationDate ? new Date(article.webPublicationDate).getTime() : now,
            interestId,
            now
          ]
        )
      }
    })

    console.log(`✓ [Guardian] Fetched ${articles.length} articles from Guardian for: ${query}`)
    return true
  } catch (err) {
    console.error(`✗ [Guardian] Error fetching from Guardian API for "${query}":`, err.message)
    return false
  }
}


// Main function to fetch articles - uses Guardian API with one retry
async function fetchArticlesForInterest(interestId, query, options = {}) {
  const hasGuardianApiKey = !!process.env.GUARDIAN_API_KEY
  const retries = options.retries ?? 1
  const timeoutMs = options.timeoutMs || 15000
  console.log(`[FetchArticles] Called for interest ${interestId}: "${query}" (Guardian API available: ${hasGuardianApiKey})`)
  
  if (!hasGuardianApiKey) {
    const errMsg = 'no active news API'
    console.error(`[FetchArticles] GUARDIAN_API_KEY not configured. ${errMsg}`)
    throw new Error(errMsg)
  }
  
  // Try Guardian API with configurable retry strategy.
  console.log(`[FetchArticles] Attempting Guardian API (${timeoutMs / 1000}-second timeout)...`)
  let attempts = 0
  let success = false

  while (attempts <= retries && !success) {
    if (attempts > 0) {
      console.log(`[FetchArticles] Guardian API failed, retrying (${attempts}/${retries})...`)
    }
    success = await fetchArticlesFromGuardian(interestId, query, { timeoutMs })
    attempts += 1
  }

  if (!success) {
    const errMsg = 'no active news API'
    console.error(`[FetchArticles] Guardian API failed after ${attempts} attempt(s). ${errMsg}`)
    throw new Error(errMsg)
  }
}

async function refreshArticlesForAllInterests(options = {}) {
  const interests = await new Promise((resolve, reject) => {
    db.all('SELECT id, name FROM interests ORDER BY name', (err, rows) => {
      if (err) return reject(err)
      resolve(rows || [])
    })
  })

  if (interests.length === 0) {
    return { total: 0, succeeded: 0, failed: 0 }
  }

  const results = await Promise.allSettled(
    interests.map((interest) =>
      fetchArticlesForInterest(interest.id, interest.name, {
        retries: options.retries ?? 0,
        timeoutMs: options.timeoutMs || 8000
      })
    )
  )

  const succeeded = results.filter(r => r.status === 'fulfilled').length
  const failed = results.length - succeeded
  return { total: interests.length, succeeded, failed }
}

// Interests endpoints
app.get('/api/interests', (req, res) => {
  db.all('SELECT * FROM interests ORDER BY name', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })
    res.json(rows || [])
  })
})

app.post('/api/interests', (req, res) => {
  const { name } = req.body
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Interest name is required' })
  }

  const createdAt = Date.now()
  db.run(
    'INSERT INTO interests (name, createdAt) VALUES (?,?)',
    [name.trim(), createdAt],
    function (err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'This interest already exists' })
        }
        return res.status(500).json({ error: err.message })
      }
      db.get('SELECT * FROM interests WHERE id = ?', [this.lastID], (err2, row) => {
        if (err2) return res.status(500).json({ error: err2.message })
        
        // Fetch articles for this new interest in the background
        fetchArticlesForInterest(row.id, name.trim()).catch(err => {
          console.error(`[ArticleFetch] Error fetching articles for "${name}":`, err.message)
          // Log the error but don't fail the interest creation itself
        })
        
        res.json(row)
      })
    }
  )
})

app.delete('/api/interests/:id', (req, res) => {
  const id = Number(req.params.id)
  db.run('DELETE FROM interests WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ deleted: this.changes })
  })
})

// Articles endpoints
app.get('/api/articles', (req, res) => {
  const query = `
    SELECT a.*, 
           json_group_array(
             json_object('id', t.id, 'name', t.name)
           ) FILTER (WHERE t.id IS NOT NULL) as tags
    FROM articles a
    LEFT JOIN tags t ON a.id = t.articleId
    GROUP BY a.id
    ORDER BY a.publishedAt DESC
    LIMIT 100
  `
  db.all(query, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })
    const articles = (rows || []).map(row => ({
      ...row,
      tags: row.tags ? JSON.parse(row.tags) : []
    }))
    res.json(articles)
  })
})

app.post('/api/articles/refresh', async (req, res) => {
  try {
    const summary = await refreshArticlesForAllInterests({ retries: 0, timeoutMs: 8000 })
    if (summary.total > 0 && summary.succeeded === 0) {
      return res.status(503).json({
        error: 'Refresh failed for all interests. Guardian API timed out or was unreachable.',
        ...summary
      })
    }
    res.json(summary)
  } catch (err) {
    if (err.message === 'no active news API') {
      return res.status(503).json({ error: 'No active news API configured. Add GUARDIAN_API_KEY.' })
    }
    res.status(500).json({ error: err.message })
  }
})

// Sample articles endpoint for demo (seeds some test data)
app.post('/api/articles/seed', (req, res) => {
  const sampleArticles = [
    {
      title: 'AI Breakthrough: New Model Achieves Human-Level Reasoning',
      description: 'Researchers announce significant advances in artificial intelligence, demonstrating improved reasoning capabilities.',
      url: 'https://example.com/article1',
      source: 'Tech News Daily',
      publishedAt: Date.now(),
      interestId: 1
    },
    {
      title: 'Climate Crisis: Nations Pledge New Carbon Reduction Targets',
      description: 'Global leaders commit to ambitious environmental goals at international summit.',
      url: 'https://example.com/article2',
      source: 'World Report',
      publishedAt: Date.now() - 3600000,
      interestId: 2
    }
  ]

  let inserted = 0
  let remaining = sampleArticles.length

  sampleArticles.forEach(article => {
    db.run(
      'INSERT OR IGNORE INTO articles (title, description, url, source, publishedAt, createdAt) VALUES (?,?,?,?,?,?)',
      [article.title, article.description, article.url, article.source, article.publishedAt, Date.now()],
      function (err) {
        if (err) {
          if (!res.headersSent) {
            res.status(500).json({ error: err.message })
          }
          return
        }

        inserted += this.changes
        remaining -= 1

        if (remaining === 0 && !res.headersSent) {
          res.json({ seeded: inserted })
        }
      }
    )
  })
})

// Bookmarks endpoints
app.get('/api/bookmarks', (req, res) => {
  const query = `
    SELECT a.*, b.id as bookmarkId, b.articleId as articleId, b.bookmarkedAt,
           json_group_array(
             json_object('id', t.id, 'name', t.name)
           ) FILTER (WHERE t.id IS NOT NULL) as tags
    FROM bookmarks b
    JOIN articles a ON b.articleId = a.id
    LEFT JOIN tags t ON a.id = t.articleId
    GROUP BY a.id
    ORDER BY b.bookmarkedAt DESC
  `
  db.all(query, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })
    const bookmarks = (rows || []).map(row => ({
      ...row,
      tags: row.tags ? JSON.parse(row.tags) : []
    }))
    res.json(bookmarks)
  })
})

app.post('/api/bookmarks', (req, res) => {
  const { articleId } = req.body
  if (!articleId) {
    return res.status(400).json({ error: 'articleId is required' })
  }

  const bookmarkedAt = Date.now()
  db.run(
    'INSERT INTO bookmarks (articleId, bookmarkedAt) VALUES (?,?)',
    [articleId, bookmarkedAt],
    function (err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'Article is already bookmarked' })
        }
        return res.status(500).json({ error: err.message })
      }
      const bookmarkId = this.lastID
      const query = `
        SELECT a.*, b.id as bookmarkId, b.articleId as articleId, b.bookmarkedAt,
               json_group_array(
                 json_object('id', t.id, 'name', t.name)
               ) FILTER (WHERE t.id IS NOT NULL) as tags
        FROM bookmarks b
        JOIN articles a ON b.articleId = a.id
        LEFT JOIN tags t ON a.id = t.articleId
        WHERE b.id = ?
        GROUP BY a.id, b.id
      `
      db.get(query, [bookmarkId], (err2, row) => {
        if (err2) return res.status(500).json({ error: err2.message })
        if (!row) return res.status(404).json({ error: 'Bookmark not found' })
        res.json({
          ...row,
          tags: row.tags ? JSON.parse(row.tags) : []
        })
      })
    }
  )
})

app.delete('/api/bookmarks/:articleId', (req, res) => {
  const articleId = Number(req.params.articleId)
  db.run('DELETE FROM bookmarks WHERE articleId = ?', [articleId], function (err) {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ deleted: this.changes })
  })
})

// Tags endpoints
app.post('/api/tags', (req, res) => {
  const { articleId, tagName } = req.body
  if (!articleId || !tagName) {
    return res.status(400).json({ error: 'articleId and tagName are required' })
  }

  const createdAt = Date.now()
  db.run(
    'INSERT INTO tags (articleId, name, createdAt) VALUES (?,?,?)',
    [articleId, tagName.trim(), createdAt],
    function (err) {
      if (err) return res.status(500).json({ error: err.message })
      db.get('SELECT * FROM tags WHERE id = ?', [this.lastID], (err2, row) => {
        if (err2) return res.status(500).json({ error: err2.message })
        res.json(row)
      })
    }
  )
})

app.delete('/api/tags/:tagId', (req, res) => {
  const tagId = Number(req.params.tagId)
  db.run('DELETE FROM tags WHERE id = ?', [tagId], function (err) {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ deleted: this.changes })
  })
})

// Serve static files in production
const port = process.env.PORT || 3333
const staticPath = path.join(__dirname, '..', 'dist')
if (fs.existsSync(staticPath)) {
  app.use(express.static(staticPath))
  app.get('*', (req, res) => {
    res.sendFile(path.join(staticPath, 'index.html'))
  })
}

app.listen(port, () => {
  console.log(`🔗 Server listening on http://localhost:${port}`)
})
