import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { openDb, setDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { createUser, issueDiscordLinkCode } from '../src/services/userService.js'
import { createEntry } from '../src/services/entryService.js'
import { setShareEnabled } from '../src/services/userService.js'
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
    body: { name, email: `${name.toLowerCase()}@example.com`, password: 'password123' },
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
  it('combines everyone who shares, ranked by balance', async () => {
    const alice = await signup('Alice')
    const bob = await signup('Bob')
    const carol = await signup('Carol')
    add(alice.id, 'A店', 10000, 25000) // +15000
    add(bob.id, 'A店', 8000, 0) // -8000
    add(bob.id, 'B店', 2000, 3000, '2026-12-02') // +1000
    add(carol.id, 'C店', 1000, 500)
    add(alice.id, 'A店', 999, 0, '2027-01-01') // 別の月

    // Carol は非公開
    const off = await request('PATCH', '/api/auth/me', { token: carol.token, body: { shareEnabled: false } })
    assert.equal(off.body.shareEnabled, false)

    const users = await request('GET', '/api/shared/users', { token: alice.token })
    assert.deepEqual(
      users.body.map((u) => [u.name, u.isSelf]),
      [
        ['Alice', true],
        ['Bob', false],
      ],
    )

    const all = await request('GET', '/api/shared/summary?month=2026-12', { token: alice.token })
    assert.equal(all.status, 200)
    assert.deepEqual(
      { spent: all.body.spent, recovered: all.body.recovered, balance: all.body.balance },
      { spent: 20000, recovered: 28000, balance: 8000 },
    )
    assert.deepEqual(
      all.body.users.map((u) => [u.name, u.balance, u.count]),
      [
        ['Alice', 15000, 1],
        ['Bob', -7000, 2],
      ],
    )
    assert.deepEqual(all.body.daily['2026-12-01'], { spent: 18000, recovered: 25000, balance: 7000 })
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

  it('refuses users who do not share, but always allows yourself', async () => {
    const alice = await signup('Alice')
    const bob = await signup('Bob')
    await request('PATCH', '/api/auth/me', { token: bob.token, body: { shareEnabled: false } })

    const denied = await request('GET', `/api/shared/summary?month=2026-12&users=${bob.id}`, { token: alice.token })
    assert.equal(denied.status, 403)
    assert.equal(denied.body.error.code, 'USER_NOT_SHARED')
    const deniedDay = await request('GET', `/api/shared/entries?date=2026-12-01&users=${bob.id}`, { token: alice.token })
    assert.equal(deniedDay.status, 403)

    const self = await request('GET', `/api/shared/summary?month=2026-12&users=${bob.id}`, { token: bob.token })
    assert.equal(self.status, 200)

    const unknown = await request('GET', '/api/shared/summary?month=2026-12&users=nope', { token: alice.token })
    assert.equal(unknown.status, 404)
  })

  it('validates the share setting', async () => {
    const alice = await signup('Alice')
    const res = await request('PATCH', '/api/auth/me', { token: alice.token, body: { shareEnabled: 'yes' } })
    assert.equal(res.status, 400)
  })
})

describe('migration', () => {
  it('adds share_enabled to an existing users table', () => {
    const file = `${process.env.TEMP ?? '/tmp'}/iem-migrate-${Date.now()}.db`
    const legacy = new DatabaseSync(file)
    legacy.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, discord_user_id TEXT UNIQUE, created_at TEXT NOT NULL);
      INSERT INTO users VALUES ('u1', 'Old', 'old@example.com', 'x', NULL, '2026-01-01');`)
    legacy.close()

    const db = openDb(file)
    assert.equal(db.prepare('SELECT share_enabled FROM users WHERE id = ?').get('u1').share_enabled, 1)
    db.close()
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
    const alice = await createUser({ name: 'Alice', email: 'a@example.com', password: 'password123' })
    const bob = await createUser({ name: 'Bob', email: 'b@example.com', password: 'password123' })
    const carol = await createUser({ name: 'Carol', email: 'c@example.com', password: 'password123' })
    linkAs(alice, 'd-alice')
    linkAs(bob, 'd-bob')
    linkAs(carol, 'd-carol')
    setShareEnabled(carol.id, false)
    add(alice.id, 'A店', 10000, 25000)
    add(bob.id, 'A店', 8000, 0)

    const everyone = total({ month: '2026-12' })
    assert.equal(everyone.ephemeral, undefined)
    const embed = everyone.embeds[0]
    assert.match(embed.title, /全員 2 人/)
    assert.match(embed.description, /1\. \*\*Alice\*\* \+¥15,000/)
    assert.match(embed.description, /2\. \*\*Bob\*\* -¥8,000/)
    assert.match(embed.description, /\+7k/)
    assert.equal(embed.fields[2].value, '+¥7,000（回収率 138.9%）')

    const selected = total({ month: '2026-12', user1: 'd-bob', user2: 'd-carol', user3: 'd-stranger' })
    assert.match(selected.embeds[0].title, /指定メンバー 1 人/)
    assert.match(selected.embeds[0].description, /<@d-carol> は非公開/)
    assert.match(selected.embeds[0].description, /<@d-stranger> は未連携/)

    const nobody = total({ user1: 'd-carol' })
    assert.equal(nobody.ephemeral, true)
    assert.match(nobody.content, /合算できるメンバーがいません/)
  })
})
