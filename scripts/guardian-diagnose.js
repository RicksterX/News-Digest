const dns = require('dns').promises
const net = require('net')
const tls = require('tls')
const https = require('https')
require('dotenv').config()

const API_BASE_URL = process.env.GUARDIAN_API_BASE_URL || 'https://content.guardianapis.com'
const parsedBaseUrl = new URL(API_BASE_URL)
const HOST = parsedBaseUrl.hostname
const PORT = Number(parsedBaseUrl.port) || 443
const BASE_PATH = parsedBaseUrl.pathname.replace(/\/+$/, '')
const TIMEOUT_MS = Number(process.env.GUARDIAN_DIAG_TIMEOUT_MS || 15000)
const API_KEY = process.env.GUARDIAN_API_KEY

function nowMs() {
  return Number(process.hrtime.bigint() / 1000000n)
}

function elapsed(startMs) {
  return nowMs() - startMs
}

function withTimeout(promiseFactory, timeoutMs, label) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms`))
    }, timeoutMs)

    promiseFactory()
      .then((result) => {
        clearTimeout(timeout)
        resolve(result)
      })
      .catch((err) => {
        clearTimeout(timeout)
        reject(err)
      })
  })
}

async function testDnsLookup() {
  const start = nowMs()
  const lookup = await withTimeout(() => dns.lookup(HOST, { all: true }), TIMEOUT_MS, 'DNS lookup')
  return {
    stage: 'dns',
    ok: true,
    ms: elapsed(start),
    details: lookup.map((entry) => `${entry.address} (${entry.family === 6 ? 'IPv6' : 'IPv4'})`)
  }
}

async function testDnsResolve() {
  const start = nowMs()
  const [v4, v6] = await withTimeout(
    async () => {
      const results = await Promise.allSettled([dns.resolve4(HOST), dns.resolve6(HOST)])
      const ipv4 = results[0].status === 'fulfilled' ? results[0].value : []
      const ipv6 = results[1].status === 'fulfilled' ? results[1].value : []
      return [ipv4, ipv6]
    },
    TIMEOUT_MS,
    'DNS resolve'
  )
  return {
    stage: 'dns-resolve',
    ok: true,
    ms: elapsed(start),
    details: { ipv4: v4, ipv6: v6 }
  }
}

async function testTcpConnect() {
  const start = nowMs()
  return withTimeout(
    () =>
      new Promise((resolve, reject) => {
        const socket = net.connect({ host: HOST, port: PORT }, () => {
          const remote = `${socket.remoteAddress || '?'}:${socket.remotePort || PORT}`
          socket.destroy()
          resolve({
            stage: 'tcp',
            ok: true,
            ms: elapsed(start),
            details: `connected to ${remote}`
          })
        })
        socket.on('error', reject)
      }),
    TIMEOUT_MS,
    'TCP connect'
  )
}

async function testTlsHandshake() {
  const start = nowMs()
  return withTimeout(
    () =>
      new Promise((resolve, reject) => {
        const socket = tls.connect(
          {
            host: HOST,
            port: PORT,
            servername: HOST
          },
          () => {
            const cert = socket.getPeerCertificate()
            const details = {
              protocol: socket.getProtocol(),
              authorized: socket.authorized,
              authorizationError: socket.authorizationError || null,
              certSubjectCN: cert && cert.subject ? cert.subject.CN : null,
              certIssuerCN: cert && cert.issuer ? cert.issuer.CN : null
            }
            socket.end()
            resolve({
              stage: 'tls',
              ok: true,
              ms: elapsed(start),
              details
            })
          }
        )
        socket.on('error', reject)
      }),
    TIMEOUT_MS,
    'TLS handshake'
  )
}

async function testHttpsHead() {
  const start = nowMs()
  const path = BASE_PATH || '/'
  return withTimeout(
    () =>
      new Promise((resolve, reject) => {
        const req = https.request(
          {
            host: HOST,
            port: PORT,
            method: 'HEAD',
            path,
            timeout: TIMEOUT_MS
          },
          (res) => {
            const location = res.headers.location || null
            resolve({
              stage: 'https-head',
              ok: true,
              ms: elapsed(start),
              details: {
                statusCode: res.statusCode,
                statusMessage: res.statusMessage,
                location
              }
            })
          }
        )
        req.on('timeout', () => {
          req.destroy(new Error(`HTTPS HEAD timed out after ${TIMEOUT_MS}ms`))
        })
        req.on('error', reject)
        req.end()
      }),
    TIMEOUT_MS + 500,
    'HTTPS HEAD'
  )
}

async function testGuardianSearch() {
  if (!API_KEY) {
    return {
      stage: 'guardian-api',
      ok: false,
      ms: 0,
      details: 'GUARDIAN_API_KEY not set'
    }
  }

  const start = nowMs()
  const path = `${BASE_PATH}/search?q=technology&page-size=1&api-key=${encodeURIComponent(API_KEY)}`
  return withTimeout(
    () =>
      new Promise((resolve, reject) => {
        const req = https.request(
          {
            host: HOST,
            port: PORT,
            method: 'GET',
            path,
            timeout: TIMEOUT_MS
          },
          (res) => {
            let body = ''
            res.on('data', (chunk) => {
              body += chunk
            })
            res.on('end', () => {
              let parsed = null
              try {
                parsed = JSON.parse(body)
              } catch (_) {}
              resolve({
                stage: 'guardian-api',
                ok: res.statusCode >= 200 && res.statusCode < 300,
                ms: elapsed(start),
                details: {
                  statusCode: res.statusCode,
                  statusMessage: res.statusMessage,
                  apiStatus: parsed && parsed.response ? parsed.response.status : null,
                  resultCount: parsed && parsed.response && parsed.response.results ? parsed.response.results.length : null,
                  message: parsed && parsed.response ? parsed.response.message || null : null
                }
              })
            })
          }
        )
        req.on('timeout', () => {
          req.destroy(new Error(`Guardian API request timed out after ${TIMEOUT_MS}ms`))
        })
        req.on('error', reject)
        req.end()
      }),
    TIMEOUT_MS + 1000,
    'Guardian API request'
  )
}

function formatResult(result) {
  const status = result.ok ? 'PASS' : 'FAIL'
  return `[${status}] ${result.stage} (${result.ms}ms) ${JSON.stringify(result.details)}`
}

function inferLikelyCause(results) {
  const firstFailure = results.find((r) => !r.ok)
  if (!firstFailure) return 'No connectivity failure detected.'
  const stage = String(firstFailure.stage || '').toLowerCase()
  if (stage === 'dns' || stage === 'dns-resolve' || stage.includes('dns')) {
    return 'Likely DNS resolution issue (local resolver, VPN, or DNS policy).'
  }
  if (stage === 'tcp' || stage.includes('tcp')) {
    return 'Likely network path/firewall issue blocking outbound TCP 443 to Guardian host.'
  }
  if (stage === 'tls' || stage.includes('tls')) {
    return 'Likely TLS interception/inspection issue, certificate trust issue, or proxy incompatibility.'
  }
  if (stage === 'https-head' || stage.includes('https')) {
    return 'Host reachable but HTTPS request fails or stalls; likely proxy/filter/content gateway issue.'
  }
  if (stage === 'guardian-api' || stage.includes('guardian')) {
    return 'Connectivity to host is OK; failure is API-level (key, account status, rate limits, or endpoint response).'
  }
  return 'Failure detected; inspect stage output for details.'
}

async function run() {
  console.log(`Guardian diagnostics for ${HOST}:${PORT}`)
  console.log(`Timeout per stage: ${TIMEOUT_MS}ms`)
  console.log(`API key: ${API_KEY ? 'SET' : 'NOT SET'}`)
  console.log('')

  const tests = [testDnsLookup, testDnsResolve, testTcpConnect, testTlsHandshake, testHttpsHead, testGuardianSearch]
  const results = []

  for (const test of tests) {
    try {
      const result = await test()
      results.push(result)
      console.log(formatResult(result))
    } catch (err) {
      const failed = {
        stage: test.name.replace(/^test/, '').toLowerCase(),
        ok: false,
        ms: TIMEOUT_MS,
        details: err.message
      }
      results.push(failed)
      console.log(formatResult(failed))
      break
    }
  }

  console.log('')
  console.log(`Likely cause: ${inferLikelyCause(results)}`)
  console.log('If this keeps failing, test the same command from another network/VPN to confirm local filtering.')
}

run().catch((err) => {
  console.error('Unexpected diagnostics error:', err.message)
  process.exit(1)
})
