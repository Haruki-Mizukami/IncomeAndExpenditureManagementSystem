import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, setDb } from '../src/db.js'
import { createApp } from '../src/app.js'

let server
let baseUrl

const request = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

const register = async (email) => {
  const res = await request('POST', '/api/auth/register', {
    body: { name: email.split('@')[0], email, password: 'password123' },
  })
  assert.equal(res.status, 201)
  return res.body.token
}

before(async () => {
  server = createApp().listen(0)
  await new Promise((r) => server.once('listening', r))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(() => server.close())

beforeEach(() => setDb(openDb(':memory:')))

describe('auth', () => {
  it('registers, logs in and returns me', async () => {
    await register('alice@example.com')
    const login = await request('POST', '/api/auth/login', {
      body: { email: 'ALICE@example.com', password: 'password123' },
    })
    assert.equal(login.status, 200)
    assert.equal(login.body.user.discordLinked, false)
    assert.equal(login.body.user.passwordHash, undefined)

    const me = await request('GET', '/api/auth/me', { token: login.body.token })
    assert.equal(me.body.email, 'alice@example.com')
  })

  it('rejects duplicate email and wrong password', async () => {
    await register('alice@example.com')
    const dup = await request('POST', '/api/auth/register', {
      body: { name: 'a', email: 'alice@example.com', password: 'password123' },
    })
    assert.equal(dup.status, 409)
    const bad = await request('POST', '/api/auth/login', {
      body: { email: 'alice@example.com', password: 'wrong-password' },
    })
    assert.equal(bad.status, 401)
    assert.equal(bad.body.error.code, 'INVALID_CREDENTIALS')
  })

  it('requires a token for transactions', async () => {
    const res = await request('GET', '/api/transactions?month=2026-12')
    assert.equal(res.status, 401)
  })
})

describe('transactions', () => {
  it('creates, lists, summarizes, updates and deletes', async () => {
    const token = await register('alice@example.com')
    const salary = await request('POST', '/api/transactions', {
      token,
      body: { type: 'income', amount: 300000, category: '給与', date: '2026-12-25' },
    })
    assert.equal(salary.status, 201)
    const lunch = await request('POST', '/api/transactions', {
      token,
      body: { type: 'expense', amount: 1200, category: '食費', memo: 'ランチ', date: '2026-12-01' },
    })
    await request('POST', '/api/transactions', {
      token,
      body: { type: 'expense', amount: 800, category: '食費', date: '2026-12-01' },
    })
    await request('POST', '/api/transactions', {
      token,
      body: { type: 'expense', amount: 999, category: '食費', date: '2027-01-01' },
    })

    const list = await request('GET', '/api/transactions?month=2026-12', { token })
    assert.equal(list.body.length, 3)
    assert.equal(list.body[0].date, '2026-12-01')

    const summary = await request('GET', '/api/transactions/summary?month=2026-12', { token })
    assert.deepEqual(
      { income: summary.body.income, expense: summary.body.expense, balance: summary.body.balance },
      { income: 300000, expense: 2000, balance: 298000 },
    )
    assert.deepEqual(summary.body.daily['2026-12-01'], { income: 0, expense: 2000 })
    assert.deepEqual(summary.body.byCategory[0], { type: 'income', category: '給与', total: 300000 })

    const updated = await request('PUT', `/api/transactions/${lunch.body.id}`, {
      token,
      body: { type: 'expense', amount: 1500, category: '交際費', memo: '', date: '2026-12-02' },
    })
    assert.equal(updated.body.amount, 1500)
    assert.equal(updated.body.date, '2026-12-02')

    const del = await request('DELETE', `/api/transactions/${salary.body.id}`, { token })
    assert.equal(del.status, 204)
    const after = await request('GET', '/api/transactions/summary?month=2026-12', { token })
    assert.equal(after.body.income, 0)
  })

  it('validates input', async () => {
    const token = await register('alice@example.com')
    for (const body of [
      { type: 'other', amount: 1, category: 'x', date: '2026-12-01' },
      { type: 'expense', amount: 0, category: 'x', date: '2026-12-01' },
      { type: 'expense', amount: 1.5, category: 'x', date: '2026-12-01' },
      { type: 'expense', amount: 1, category: '', date: '2026-12-01' },
      { type: 'expense', amount: 1, category: 'x', date: '2026-02-30' },
    ]) {
      const res = await request('POST', '/api/transactions', { token, body })
      assert.equal(res.status, 400, JSON.stringify(body))
    }
    const badMonth = await request('GET', '/api/transactions?month=2026-13', { token })
    assert.equal(badMonth.status, 400)
  })

  it('isolates data between users', async () => {
    const alice = await register('alice@example.com')
    const bob = await register('bob@example.com')
    const tx = await request('POST', '/api/transactions', {
      token: alice,
      body: { type: 'expense', amount: 500, category: '食費', date: '2026-12-01' },
    })

    const bobList = await request('GET', '/api/transactions?month=2026-12', { token: bob })
    assert.deepEqual(bobList.body, [])
    const bobUpdate = await request('PUT', `/api/transactions/${tx.body.id}`, {
      token: bob,
      body: { type: 'expense', amount: 1, category: '食費', date: '2026-12-01' },
    })
    assert.equal(bobUpdate.status, 404)
    const bobDelete = await request('DELETE', `/api/transactions/${tx.body.id}`, { token: bob })
    assert.equal(bobDelete.status, 404)
  })
})

describe('discord link', () => {
  it('issues a link code and unlinks', async () => {
    const token = await register('alice@example.com')
    const res = await request('POST', '/api/discord/link-code', { token })
    assert.equal(res.status, 201)
    assert.match(res.body.code, /^[A-Z2-9]{8}$/)

    const unlink = await request('DELETE', '/api/discord/link', { token })
    assert.equal(unlink.status, 204)
  })
})
