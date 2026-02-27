# Ricky's News Hub MVP

A personalized news app built with React, Vite, Express, and SQLite.

## Features

- Add and remove interests
- Fetch latest articles for each interest from The Guardian Open Platform API
- Read daily digest articles grouped by date
- Bookmark and unbookmark articles
- Tag bookmarked articles and filter by tags

## Tech Stack

- Frontend: React 18 + Vite
- Backend: Express.js
- Database: SQLite3
- News source: The Guardian Open Platform API

## Getting Started

### Prerequisites

- Node.js 16+
- Guardian API key from https://open-platform.theguardian.com/

### Installation

```bash
npm install
```

### Environment

1. Copy `.env.example` to `.env`.
2. Set your key:

```bash
GUARDIAN_API_KEY=your_guardian_api_key_here
GUARDIAN_API_BASE_URL=https://content.guardianapis.com
PORT=3333
```

Run Guardian connectivity diagnostics:

```bash
npm run diagnose-guardian
```

### Development

Run both services:

Terminal 1:

```bash
npm run dev
```

Terminal 2:

```bash
npm run start-server
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3333`

## Build and Run

```bash
npm run build
npm run start-server
```

The built frontend is served by Express on `http://localhost:3333`.

## API Endpoints

### Interests

- `GET /api/interests`
- `POST /api/interests`
- `DELETE /api/interests/:id`

### Articles

- `GET /api/articles`
- `POST /api/articles/seed` (local demo data)

### Bookmarks

- `GET /api/bookmarks`
- `POST /api/bookmarks`
- `DELETE /api/bookmarks/:articleId`

### Tags

- `POST /api/tags`
- `DELETE /api/tags/:tagId`

## Notes

- Article ingestion happens in the background when adding an interest.
- The app performs follow-up refreshes so newly fetched articles appear automatically.
- For setup troubleshooting, see `NEWSAPI_SETUP.md` (Guardian integration guide).

## License

MIT
