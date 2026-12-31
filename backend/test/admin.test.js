import { after, before, beforeEach, it } from 'node:test'
import assert from 'node:assert/strict'
import { getDb, openDb, setDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { createUser, findUserByLoginId } from '../src/services/userService.js'
import { createManagedUser, promoteAdmin } from '../src/services/adminService.js'
import { createToken } from '../src/middleware/auth.js'
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

let server
let baseUrl
let admin
let regular
const request = async (method, path, token, body) => {
  const response = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: response.status, body: await response.json() }
}
const profile = (isAdmin = true) => ({ name: 'Admin', loginId: 'admin', isAdmin })
before(async () => {
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})
after(() => server.close())
beforeEach(async () => {
  setDb(openDb(':memory:'))
  admin = await createUser({ name: 'Admin', loginId: 'admin', password: 'password123' })
  regular = await createUser({ name: 'Regular', loginId: 'regular', password: 'password123' })
  // 昇格前の JWT でも DB の現在の権限を使う。
  admin.token = createToken(admin)
  regular.token = createToken(regular)
  promoteAdmin('admin')
})

it('protects every management operation and returns no password hashes', async () => {
  for (const [method, path, body] of [
    ['GET', '/admin/users'],
    ['POST', '/admin/users', { ...profile(), password: 'password123' }],
    ['PUT', `/admin/users/${admin.id}`, profile()],
    ['POST', '/admin/invites', { loginId: 'invited' }],
  ]) {
    assert.equal((await request(method, path, undefined, body)).status, 401)
    assert.equal((await request(method, path, regular.token, body)).status, 403)
  }
  const result = await request('GET', '/admin/users', admin.token)
  assert.equal(result.status, 200)
  assert.equal(result.body.find((user) => user.id === admin.id).isAdmin, true)
  assert.equal(JSON.stringify(result.body).includes('password_hash'), false)
})

it('creates users and invite URLs, validates duplicates and invalid input', async () => {
  const invite = await request('POST', '/admin/invites', admin.token, { loginId: 'invited' })
  assert.equal(invite.status, 201)
  assert.ok(invite.body.url.includes(`/register#${invite.body.token}`))
  const input = { name: 'Created', loginId: 'created', password: 'password123', isAdmin: false }
  assert.equal((await request('POST', '/admin/users', admin.token, input)).status, 201)
  assert.equal((await request('POST', '/admin/users', admin.token, input)).status, 409)
  assert.equal((await request('POST', '/admin/users', admin.token, { ...input, loginId: 'other', password: 'short' })).status, 400)
  assert.equal((await request('PUT', `/admin/users/${regular.id}`, admin.token, { ...input, isAdmin: 'true' })).status, 400)
})

it('rejects last-admin demotion and immediately revokes a demoted admin', async () => {
  const rejected = await request('PUT', `/admin/users/${admin.id}`, admin.token, profile(false))
  assert.equal(rejected.body.error.code, 'LAST_ADMIN')
  assert.equal((await request('PUT', `/admin/users/${regular.id}`, admin.token,
    { name: 'Second', loginId: 'regular', isAdmin: true })).status, 200)
  assert.equal((await request('PUT', `/admin/users/${admin.id}`, regular.token, profile(false))).status, 200)
  assert.equal((await request('GET', '/admin/users', admin.token)).status, 403)
})

it('resets passwords, revokes existing sessions, and preserves unrelated data', async () => {
  getDb().prepare('INSERT INTO items (id, user_id, name, created_at) VALUES (?, ?, ?, ?)').run(
    'item', regular.id, 'Existing item', new Date().toISOString(),
  )
  const result = await request('PUT', `/admin/users/${regular.id}`, admin.token,
    { name: 'Updated', loginId: 'renamed', isAdmin: false, password: 'newpassword123' })
  assert.equal(result.status, 200)
  assert.equal(result.body.id, regular.id)
  assert.equal((await request('GET', '/auth/me', regular.token)).status, 401)
  const login = await request('POST', '/auth/login', undefined, { loginId: 'renamed', password: 'newpassword123' })
  assert.equal(login.status, 200)
  assert.equal((await request('GET', '/auth/me', login.body.token)).body.name, 'Updated')
  assert.equal(findUserByLoginId('regular'), null)
  assert.equal(getDb().prepare('SELECT user_id FROM items WHERE id = ?').get('item').user_id, regular.id)
})

it('rechecks privileges after asynchronous password hashing', async () => {
  const pending = createManagedUser(
    { name: 'New', loginId: 'newuser', password: 'password123', isAdmin: true }, admin.id,
  )
  getDb().prepare('UPDATE users SET is_admin = 0 WHERE id = ?').run(admin.id)
  await assert.rejects(pending, { code: 'FORBIDDEN' })
  assert.equal(findUserByLoginId('newuser'), null)
})

it('keeps legacy email login IDs editable without forcing an ID change', async () => {
  const legacy = await createUser({ name: 'Legacy', loginId: 'old@example.com', password: 'password123' })
  assert.equal((await request('PUT', `/admin/users/${legacy.id}`, admin.token,
    { name: 'New name', loginId: 'old@example.com', isAdmin: false })).status, 200)
})

it('migrates existing users without granting administrator privileges or losing passwords', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iem-admin-'))
  const file = path.join(dir, 'old.db')
  const legacy = new DatabaseSync(file)
  legacy.exec(`CREATE TABLE users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, login_id TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, discord_user_id TEXT UNIQUE, created_at TEXT NOT NULL);
    INSERT INTO users VALUES ('existing', 'Existing', 'existing', 'hash', NULL, '2026-01-01');`)
  legacy.close()
  let migrated
  try {
    migrated = openDb(file)
    const row = migrated.prepare('SELECT * FROM users').get()
    assert.equal(row.is_admin, 0)
    assert.equal(row.session_version, 0)
    assert.equal(row.password_hash, 'hash')
  } finally {
    migrated?.close()
    fs.rmSync(file)
    fs.rmdirSync(dir)
  }
})
