import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, setDb } from '../src/db.js'
import { createApp } from '../src/app.js'

const WINDOW_MS = 15 * 60 * 1000

let server
let baseUrl
let clock

const startApp = async (throttle) => {
  server = createApp({ webDistDir: null, loginThrottle: { ...throttle, now: () => clock } }).listen(0)
  await new Promise((r) => server.once('listening', r))
  baseUrl = `http://127.0.0.1:${server.address().port}`
}

const post = async (path, body, headers = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  return { status: res.status, headers: res.headers, body: await res.json() }
}

const login = (email, password, headers) => post('/api/auth/login', { email, password }, headers)

const register = (email) =>
  post('/api/auth/register', { name: email.split('@')[0], email, password: 'password123' })

beforeEach(() => {
  clock = Date.parse('2026-12-28T00:00:00Z')
  setDb(openDb(':memory:'))
})

afterEach(() => server?.close())

describe('login throttle', () => {
  it('blocks an account after 5 failures, even with the right password, until the window ends', async () => {
    await startApp()
    await register('alice@example.com')

    for (let i = 0; i < 5; i += 1) {
      assert.equal((await login('alice@example.com', 'wrong-password')).status, 401)
    }
    const blocked = await login('ALICE@example.com', 'password123')
    assert.equal(blocked.status, 429)
    assert.equal(blocked.body.error.code, 'TOO_MANY_ATTEMPTS')
    assert.equal(blocked.headers.get('retry-after'), String(WINDOW_MS / 1000))

    clock += WINDOW_MS
    assert.equal((await login('alice@example.com', 'password123')).status, 200)
  })

  it('resets the account count after a successful login', async () => {
    await startApp()
    await register('alice@example.com')

    for (let i = 0; i < 4; i += 1) await login('alice@example.com', 'wrong-password')
    assert.equal((await login('alice@example.com', 'password123')).status, 200)
    for (let i = 0; i < 4; i += 1) {
      assert.equal((await login('alice@example.com', 'wrong-password')).status, 401)
    }
  })

  it('blocks a client that fails across many addresses', async () => {
    await startApp({ maxPerAccount: 100, maxPerIp: 3 })
    await register('alice@example.com')

    for (const email of ['a@example.com', 'b@example.com', 'c@example.com']) {
      assert.equal((await login(email, 'wrong-password')).status, 401)
    }
    assert.equal((await login('alice@example.com', 'password123')).status, 429)
  })

  it('counts clients behind the local proxy separately', async () => {
    await startApp({ maxPerAccount: 2 })
    await register('alice@example.com')
    const attacker = { 'X-Forwarded-For': '203.0.113.10' }
    const owner = { 'X-Forwarded-For': '198.51.100.20' }

    await login('alice@example.com', 'wrong-password', attacker)
    await login('alice@example.com', 'wrong-password', attacker)
    assert.equal((await login('alice@example.com', 'password123', attacker)).status, 429)

    // 他人が失敗を重ねても、本人の接続元からはログインできる
    assert.equal((await login('alice@example.com', 'password123', owner)).status, 200)
  })

  it('does not count invalid requests as failures', async () => {
    await startApp({ maxPerAccount: 1, maxPerIp: 1 })
    await register('alice@example.com')

    assert.equal((await login('alice@example.com', '')).status, 400)
    assert.equal((await login('alice@example.com', 'password123')).status, 200)
  })
})
