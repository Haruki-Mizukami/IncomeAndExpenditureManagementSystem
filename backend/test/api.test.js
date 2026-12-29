import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, setDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { createInvite, INVITE_TTL_MS } from '../src/services/inviteService.js'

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

const register = async (loginId) => {
  const res = await request('POST', '/api/auth/register', {
    body: { token: createInvite(loginId).token, name: loginId, password: 'password123' },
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
    await register('alice')
    const login = await request('POST', '/api/auth/login', {
      body: { loginId: 'ALICE', password: 'password123' },
    })
    assert.equal(login.status, 200)
    assert.equal(login.body.user.discordLinked, false)
    assert.equal(login.body.user.passwordHash, undefined)

    const me = await request('GET', '/api/auth/me', { token: login.body.token })
    assert.equal(me.body.loginId, 'alice')
  })

  it('refuses to register without a valid invite', async () => {
    const expired = createInvite('alice', Date.now() - INVITE_TTL_MS - 1000).token
    for (const body of [{}, { loginId: 'alice' }, { token: 'unknown' }, { token: expired }]) {
      const res = await request('POST', '/api/auth/register', {
        body: { name: 'a', password: 'password123', ...body },
      })
      assert.equal(res.status, 400)
      assert.equal(res.body.error.code, 'INVALID_INVITE')
    }
  })

  it('uses an invite once, with the login ID it was issued for', async () => {
    const { token } = createInvite('Alice')
    const invite = await request('POST', '/api/auth/invite', { body: { token } })
    assert.equal(invite.body.loginId, 'alice')

    // パスワードが短くて失敗しても、招待は残る
    const signup = (password) =>
      request('POST', '/api/auth/register', { body: { token, loginId: 'mallory', name: 'A', password } })
    assert.equal((await signup('short')).body.error.code, 'VALIDATION_ERROR')

    const results = await Promise.all([signup('password123'), signup('password123')])
    const created = results.filter((r) => r.status === 201)
    assert.equal(created.length, 1)
    assert.equal(created[0].body.user.loginId, 'alice')
    // 処理の重なり方によって、招待が使用済み（400）か ID が使用済み（409）になる
    assert.ok([400, 409].includes(results.find((r) => r.status !== 201).status))
    assert.equal((await request('POST', '/api/auth/invite', { body: { token } })).status, 400)
  })

  it('replaces an unused invite and rejects taken or malformed IDs', async () => {
    const old = createInvite('alice').token
    createInvite('alice')
    assert.equal((await request('POST', '/api/auth/invite', { body: { token: old } })).status, 400)
    await register('alice')
    assert.throws(() => createInvite('ALICE'), { code: 'LOGIN_ID_EXISTS' })
    for (const id of [undefined, '', 'ab', 'a b c', 'a@b.example']) {
      assert.throws(() => createInvite(id), { code: 'VALIDATION_ERROR' })
    }
  })

  it('rejects a wrong password', async () => {
    await register('alice')
    const bad = await request('POST', '/api/auth/login', {
      body: { loginId: 'alice', password: 'wrong-password' },
    })
    assert.equal(bad.status, 401)
    assert.equal(bad.body.error.code, 'INVALID_CREDENTIALS')
  })

  it('requires a token', async () => {
    assert.equal((await request('GET', '/api/entries?month=2026-12')).status, 401)
    assert.equal((await request('GET', '/api/items')).status, 401)
  })
})

describe('entries', () => {
  it('creates, lists, summarizes, updates and deletes', async () => {
    const token = await register('alice')
    const first = await request('POST', '/api/entries', {
      token,
      body: { item: 'A店', spent: 10000, recovered: 25000, date: '2026-12-01' },
    })
    assert.equal(first.status, 201)
    assert.equal(first.body.balance, 15000)
    await request('POST', '/api/entries', {
      token,
      body: { item: 'B店', spent: 8000, recovered: 0, memo: '負け', date: '2026-12-01' },
    })
    await request('POST', '/api/entries', {
      token,
      body: { item: 'A店', spent: 5000, date: '2026-12-10' },
    })
    await request('POST', '/api/entries', {
      token,
      body: { item: 'A店', spent: 999, recovered: 0, date: '2027-01-01' },
    })

    const list = await request('GET', '/api/entries?month=2026-12', { token })
    assert.equal(list.body.length, 3)

    const summary = await request('GET', '/api/entries/summary?month=2026-12', { token })
    assert.deepEqual(
      { spent: summary.body.spent, recovered: summary.body.recovered, balance: summary.body.balance },
      { spent: 23000, recovered: 25000, balance: 2000 },
    )
    assert.deepEqual(summary.body.daily['2026-12-01'], { spent: 18000, recovered: 25000, balance: 7000 })
    assert.deepEqual(summary.body.byItem[0], { item: 'A店', count: 2, spent: 15000, recovered: 25000, balance: 10000 })

    const updated = await request('PUT', `/api/entries/${first.body.id}`, {
      token,
      body: { item: 'C店', spent: 3000, recovered: 1000, memo: '', date: '2026-12-02' },
    })
    assert.equal(updated.body.balance, -2000)
    assert.equal(updated.body.date, '2026-12-02')

    const del = await request('DELETE', `/api/entries/${first.body.id}`, { token })
    assert.equal(del.status, 204)
    const afterDelete = await request('GET', '/api/entries/summary?month=2026-12', { token })
    assert.equal(afterDelete.body.recovered, 0)
  })

  it('validates input', async () => {
    const token = await register('alice')
    for (const body of [
      { item: '', spent: 1, recovered: 0, date: '2026-12-01' },
      { item: 'x', spent: 0, recovered: 0, date: '2026-12-01' },
      { item: 'x', spent: -1, recovered: 10, date: '2026-12-01' },
      { item: 'x', spent: 1.5, recovered: 0, date: '2026-12-01' },
      { item: 'x'.repeat(31), spent: 1, recovered: 0, date: '2026-12-01' },
      { item: 'x', spent: 1, recovered: 0, date: '2026-02-30' },
    ]) {
      const res = await request('POST', '/api/entries', { token, body })
      assert.equal(res.status, 400, JSON.stringify(body))
    }
    const badMonth = await request('GET', '/api/entries?month=2026-13', { token })
    assert.equal(badMonth.status, 400)
  })

  it('isolates data between users', async () => {
    const alice = await register('alice')
    const bob = await register('bob')
    const entry = await request('POST', '/api/entries', {
      token: alice,
      body: { item: 'A店', spent: 500, recovered: 0, date: '2026-12-01' },
    })

    assert.deepEqual((await request('GET', '/api/entries?month=2026-12', { token: bob })).body, [])
    const bobUpdate = await request('PUT', `/api/entries/${entry.body.id}`, {
      token: bob,
      body: { item: 'x', spent: 1, recovered: 0, date: '2026-12-01' },
    })
    assert.equal(bobUpdate.status, 404)
    assert.equal((await request('DELETE', `/api/entries/${entry.body.id}`, { token: bob })).status, 404)
  })
})

describe('items', () => {
  it('registers items per user, ordered by usage', async () => {
    const alice = await register('alice')
    const bob = await register('bob')

    const a = await request('POST', '/api/items', { token: alice, body: { name: ' A店 ' } })
    assert.equal(a.status, 201)
    assert.equal(a.body.name, 'A店')
    await request('POST', '/api/items', { token: alice, body: { name: 'B店' } })
    const dup = await request('POST', '/api/items', { token: alice, body: { name: 'A店' } })
    assert.equal(dup.status, 409)

    await request('POST', '/api/entries', {
      token: alice,
      body: { item: 'B店', spent: 100, recovered: 0, date: '2026-12-01' },
    })
    const list = await request('GET', '/api/items', { token: alice })
    assert.deepEqual(
      list.body.map((i) => [i.name, i.useCount]),
      [
        ['B店', 1],
        ['A店', 0],
      ],
    )

    assert.deepEqual((await request('GET', '/api/items', { token: bob })).body, [])
    assert.equal((await request('DELETE', `/api/items/${a.body.id}`, { token: bob })).status, 404)
    assert.equal((await request('DELETE', `/api/items/${a.body.id}`, { token: alice })).status, 204)
  })
})

describe('discord link', () => {
  it('issues a link code and unlinks', async () => {
    const token = await register('alice')
    const res = await request('POST', '/api/discord/link-code', { token })
    assert.equal(res.status, 201)
    assert.match(res.body.code, /^[A-Z2-9]{8}$/)
    assert.equal((await request('DELETE', '/api/discord/link', { token })).status, 204)
  })
})
