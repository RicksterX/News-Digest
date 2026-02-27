const fetch = require('node-fetch')
require('dotenv').config()

async function testNewsAPI() {
  const apiKey = process.env.NEWS_API_KEY
  console.log('API Key:', apiKey ? `${apiKey.substring(0, 5)}...${apiKey.substring(-5)}` : 'NOT SET')
  
  const url = `https://newsapi.org/v2/everything?q=technology&sortBy=publishedAt&language=en&pageSize=5&apiKey=${apiKey}`
  console.log('URL:', url.substring(0, 80) + '...')
  
  try {
    console.log('Fetching...')
    const response = await fetch(url)
    console.log('Response status:', response.status, response.statusText)
    console.log('Response headers:', response.headers.raw())
    
    const data = await response.json()
    console.log('Response data:', JSON.stringify(data, null, 2).substring(0, 500))
  } catch (err) {
    console.error('Error:', err.message)
  }
}

testNewsAPI()
