import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { openDb, setDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { createInvite } from '../src/services/inviteService.js'
import { createUser, issueDiscordLinkCode } from '../src/services/userService.js'
import { createEntry } from '../src/services/entryService.js'
import { runCommand } from '../src/discord/handlers.js'

let server
let baseUrl

const request = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

const signup = async (name) => {
  const res = await request('POST', '/api/auth/register', {
    body: { name, token: createInvite(name).token, password: 'password123' },
  })
  return { token: res.body.token, id: res.body.user.id }
}

const add = (userId, item, spent, recovered, date = '2026-12-01') =>
  createEntry(userId, { item, spent, recovered, date })

before(async () => {
  server = createApp().listen(0)
  await new Promise((r) => server.once('listening', r))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(() => server.close())

beforeEach(() => setDb(openDb(':memory:')))

describe('shared summary API', () => {
  it('combines everyone, ranked by balance', async () => {
    const alice = await signup('Alice')
    const bob = await signup('Bob')
    const carol = await signup('Carol')
    add(alice.id, 'A店', 10000, 25000) // +15000
    add(bob.id, 'A店', 8000, 0) // -8000
    add(bob.id, 'B店', 2000, 3000, '2026-12-02') // +1000
    add(carol.id, 'C店', 1000, 500)
    add(alice.id, 'A店', 999, 0, '2027-01-01') // 別の月

    const users = await request('GET', '/api/shared/users', { token: alice.token })
    assert.deepEqual(
      users.body.map((u) => [u.name, u.isSelf]),
      [
        ['Alice', true],
        ['Bob', false],
        ['Carol', false],
      ],
    )

    const all = await request('GET', '/api/shared/summary?month=2026-12', { token: alice.token })
    assert.equal(all.status, 200)
    assert.deepEqual(
      { spent: all.body.spent, recovered: all.body.recovered, balance: all.body.balance },
      { spent: 21000, recovered: 28500, balance: 7500 },
    )
    assert.deepEqual(
      all.body.users.map((u) => [u.name, u.balance, u.count]),
      [
        ['Alice', 15000, 1],
        ['Carol', -500, 1],
        ['Bob', -7000, 2],
      ],
    )
    assert.deepEqual(all.body.daily['2026-12-01'], { spent: 19000, recovered: 25500, balance: 6500 })
    assert.deepEqual(all.body.byItem[0], { item: 'A店', count: 2, spent: 18000, recovered: 25000, balance: 7000 })
  })

  it('combines only the selected users', async () => {
    const alice = await signup('Alice')
    const bob = await signup('Bob')
    const carol = await signup('Carol')
    add(alice.id, 'A店', 1000, 0)
    add(bob.id, 'A店', 2000, 0)
    add(carol.id, 'A店', 4000, 0)

    const res = await request('GET', `/api/shared/summary?month=2026-12&users=${bob.id},${carol.id}`, {
      token: alice.token,
    })
    assert.equal(res.body.spent, 6000)
    assert.deepEqual(res.body.users.map((u) => u.name).sort(), ['Bob', 'Carol'])

    const entries = await request('GET', `/api/shared/entries?date=2026-12-01&users=${alice.id},${bob.id}`, {
      token: alice.token,
    })
    assert.deepEqual(entries.body.map((e) => [e.userName, e.spent]), [
      ['Alice', 1000],
      ['Bob', 2000],
    ])
  })

  it('lets anyone view any user, and 404s unknown users', async () => {
    const alice = await signup('Alice')
    const bob = await signup('Bob')
    add(bob.id, 'A店', 2000, 0)

    const summary = await request('GET', `/api/shared/summary?month=2026-12&users=${bob.id}`, { token: alice.token })
    assert.equal(summary.status, 200)
    assert.equal(summary.body.spent, 2000)
    const day = await request('GET', `/api/shared/entries?date=2026-12-01&users=${bob.id}`, { token: alice.token })
    assert.equal(day.status, 200)
    assert.equal(day.body.length, 1)

    const unknown = await request('GET', '/api/shared/summary?month=2026-12&users=nope', { token: alice.token })
    assert.equal(unknown.status, 404)
  })

  it('no longer offers a share setting', async () => {
    const alice = await signup('Alice')
    const me = await request('GET', '/api/auth/me', { token: alice.token })
    assert.equal(me.body.shareEnabled, undefined)
    const res = await request('PATCH', '/api/auth/me', { token: alice.token, body: { shareEnabled: false } })
    assert.equal(res.status, 404)
  })
})

describe('migration', () => {
  it('drops the old share_enabled column and keeps the users', () => {
    const file = `${process.env.TEMP ?? '/tmp'}/iem-migrate-${Date.now()}.db`
    const legacy = new DatabaseSync(file)
    legacy.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, discord_user_id TEXT UNIQUE,
      share_enabled INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
      INSERT INTO users VALUES ('u1', 'Old', 'old@example.com', 'x', NULL, 0, '2026-01-01');`)
    legacy.close()

    const db = openDb(file)
    const columns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name)
    assert.equal(columns.includes('share_enabled'), false)
    // メールアドレスはログイン ID として引き継ぐ
    assert.equal(columns.includes('email'), false)
    assert.equal(db.prepare('SELECT login_id FROM users').get().login_id, 'old@example.com')
    assert.equal(db.prepare('SELECT name FROM users WHERE id = ?').get('u1').name, 'Old')
    db.close()
    fs.rmSync(file, { force: true })
  })
})

describe('/total command', () => {
  const linkAs = (user, discordId) => {
    const { code } = issueDiscordLinkCode(user.id)
    runCommand({ name: 'link', getOption: (k) => (k === 'code' ? code : null), discordUserId: discordId })
  }
  const total = (options, discordUserId = 'd-alice') =>
    runCommand({ name: 'total', getOption: (k) => options[k] ?? null, discordUserId })

  it('shows everyone combined publicly, and selected members with notes', async () => {
    const alice = await createUser({ name: 'Alice', loginId: 'alice', password: 'password123' })
    const bob = await createUser({ name: 'Bob', loginId: 'bob', password: 'password123' })
    const carol = await createUser({ name: 'Carol', loginId: 'carol', password: 'password123' })
    linkAs(alice, 'd-alice')
    linkAs(bob, 'd-bob')
    linkAs(carol, 'd-carol')
    add(alice.id, 'A店', 10000, 25000)
    add(bob.id, 'A店', 8000, 0)

    const everyone = total({ month: '2026-12' })
    assert.equal(everyone.ephemeral, undefined)
    const embed = everyone.embeds[0]
    assert.match(embed.title, /全員 3 人/)
    assert.match(embed.description, /1\. \*\*Alice\*\* \+¥15,000/)
    assert.match(embed.description, /2\. \*\*Carol\*\* \+¥0/)
    assert.match(embed.description, /3\. \*\*Bob\*\* -¥8,000/)
    assert.match(embed.description, /\+7k/)
    assert.equal(embed.fields[2].value, '+¥7,000（回収率 138.9%）')

    const selected = total({ month: '2026-12', user1: 'd-bob', user2: 'd-carol', user3: 'd-stranger' })
    assert.match(selected.embeds[0].title, /指定メンバー 2 人/)
    assert.match(selected.embeds[0].description, /<@d-stranger> は未連携/)

    const nobody = total({ user1: 'd-stranger' })
    assert.equal(nobody.ephemeral, true)
    assert.match(nobody.content, /合算できるメンバーがいません/)
  })
})
