# Guardian API Integration Guide

This guide explains how to set up The Guardian's Open Platform API for news coverage in your Ricky's News Hub app.

## What is Guardian API?

[The Guardian Open Platform](https://open-platform.theguardian.com/) provides free access to Guardian news content and metadata. It covers global long-form journalism across all major topics.

## Why Use Guardian API?

| Feature | Guardian API | Hacker News |
|---------|------------|-------------|
| **News Sources** | The Guardian (global coverage) | Single source (tech-focused) |
| **Coverage** | All topics - world, politics, sports, tech, culture | Tech & startups only |
| **Article Quality** | Long-form investigative journalism | Brief links & discussions |
| **API Key Required** | Yes (free tier available) | No |
| **Daily Requests (Free)** | Unlimited | Unlimited |
| **Setup Time** | 3 minutes | N/A (built-in) |

## Quick Start (5 minutes)

### 1. Create a Guardian Open Platform Account

1. Go to [https://open-platform.theguardian.com/](https://open-platform.theguardian.com/)
2. Click **"Register"** in the top navigation
3. Fill in your details (name, email, organization)
4. Agree to terms and submit
5. Check your email for confirmation link
6. Copy your API key from the dashboard

### 2. Add API Key to Your Project

1. Open `.env` file in the project root:
```bash
nano .env
```

2. Add or update the `GUARDIAN_API_KEY` line:
```
GUARDIAN_API_KEY=your_actual_api_key_here
PORT=3333
```

3. Save the file (Ctrl+X, then Y in nano)

4. **Restart the backend server:**
   - Kill the existing server: `Ctrl+C`
   - Start it again: `npm run start-server`

### 3. Test It

1. Add a new interest (e.g., "Climate", "Technology", "Politics")
2. Watch the console - you'll see:
   ```
   ✓ [Guardian] Fetched 20 articles from Guardian for: Climate
   ```

3. Check the Daily Digest tab - articles will be from The Guardian

## How It Works

### When You Add an Interest

1. You enter an interest (e.g., "Artificial Intelligence")
2. Server fetches 20 latest articles about "Artificial Intelligence" from Guardian API
3. Articles are stored in SQLite database
4. They appear in your Daily Digest with Guardian metadata

### If Guardian API Fails

When the Guardian API fails:
1. Server automatically retries once
2. If still unavailable after retry, displays error: **"no active news API"**
3. No fallback to other news sources - Guardian is the primary and only source

### Supported Interest Topics with Guardian API

You can use any keyword. Popular categories include:

**Technology:**
- Artificial Intelligence, Machine Learning, Cybersecurity, Technology, Web3, Tech Industry, Electric Vehicles, Programming

**World News:**
- Climate crisis, World news, Global security, Europe, Asia-Pacific, Americas, Africa, Middle East

**Politics:**
- UK politics, US politics, Elections, Government, Parliament, Politics News, Policy

**Culture & Lifestyle:**
- Books, Films, Music, Television, Art, Food & drink, Fitness, Health, Education, Relationships

**Business & Science:**
- Business, Science, Economics, Markets, Finance, Health & wellbeing, Environment

**Examples of interests you could create:**
- "ChatGPT"
- "Climate Change"
- "UK Elections"
- "Tesla"
- "Space Exploration"
- "Renewable Energy"
- "Pandemic"
- "AI Ethics"

## Monitoring API Usage

### Understanding Your Quota

The Guardian Open Platform **free tier has unlimited requests**, unlike other news APIs. You can use it freely for:
- Personal projects
- Educational purposes
- Non-commercial applications

### Best Practices

- Add interests on topics you genuinely follow
- Bookmarks and browsing articles = FREE (no additional requests)
- Only fetching new articles uses API quota (which is unlimited)

## Troubleshooting

### No Articles Appearing / Error Shows

**Solution:** 
1. Check that `.env` file has `GUARDIAN_API_KEY` set
2. Verify it's the correct key from your Guardian dashboard
3. Restart the server: `npm run start-server`
4. Check server console for `✓ [Guardian]` message

### Getting an Error Message: "no active news API"

**Possible Causes:**
- `GUARDIAN_API_KEY` environment variable not set
- Invalid API key - wrong key copied from dashboard
- Guardian API service is temporarily unavailable
- Interest keyword is too obscure (try a simpler topic)

**Solution:**
1. Verify API key in [Guardian Open Platform dashboard](https://open-platform.theguardian.com/)
2. Double-check it matches exactly in your `.env` file (no extra spaces)
3. Restart the server
4. Try a simple interest like "news" or "technology"
5. Check server console logs for detailed error messages

### Articles Loading Slowly

The Guardian API may take 5-15 seconds to respond. This is normal because:
- Server has a 15-second timeout for each request
- Guardian API sometimes needs time to search its archive
- If timeout occurs, server automatically retries once

## API Documentation Reference

For more details about Guardian API:
- [Guardian Open Platform Documentation](https://open-platform.theguardian.com/documentation/)
- [Search Syntax Guide](https://open-platform.theguardian.com/documentation/search)
- [API Examples](https://open-platform.theguardian.com/documentation/guardian-open-platform-code-library)

## If You Want to Switch News Sources

To use a different news API instead of Guardian:

1. Create a new fetch function in `server/index.js`:
```javascript
async function fetchArticlesFromYourAPI(interestId, query) {
  // Your API implementation
}
```

2. Update `fetchArticlesForInterest()` to call your function

3. Update `.env` with your new API key variable name

Other options:
- **NewsAPI.org** - Multiple global news sources (100 req/day free)
- **New York Times API** - Quality US journalism
- **Reuters/AP Feed** - Wire service content
- **RSS Feeds** - From any news website

## Error Message Details

You may see these messages in the server console:

| Message | Meaning |
|---------|---------|
| `[Guardian] GUARDIAN_API_KEY not set` | Environment variable missing from `.env` |
| `[Guardian] Guardian API error: 401` | Invalid or expired API key |
| `[Guardian] Guardian API error: 429` | Rate limit exceeded (unlikely on free tier) |
| `Guardian API failed after retry. No active news API available.` | API unreachable after one retry |

## Need Help?

- **Guardian API Questions**: [open-platform.theguardian.com/documentation](https://open-platform.theguardian.com/documentation/)
- **API Key Issues**: Check your [Guardian dashboard](https://open-platform.theguardian.com/)
- **App Issues**: Check server console output for `[Guardian]` prefixed messages

---

**Happy reading! 📰**
