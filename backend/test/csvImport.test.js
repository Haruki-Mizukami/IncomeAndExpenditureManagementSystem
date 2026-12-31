import { after, before, beforeEach, it } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { getDb, openDb, setDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { createUser } from '../src/services/userService.js'
import { createToken } from '../src/middleware/auth.js'
import { CSV_COLUMNS, importCsv, MAX_CSV_BYTES } from '../src/services/csvImportService.js'
import { createEntry, deleteEntry, getEntry, getMonthlySummary, updateEntry } from '../src/services/entryService.js'

const header = CSV_COLUMNS.join(',')
const sample = '2026/12/28,"","","","","","","",7000,28000,21000,"",0.0,0.0'
const csv = `${header}\r\n${sample}\r\n`
let server
let base
let user
before(async () => {
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})
after(() => server.close())
beforeEach(async () => {
  setDb(openDb(':memory:'))
  user = await createUser({ name: 'CSV', loginId: 'csv', password: 'password123' })
})
const request = async (body, token = createToken(user)) => {
  const response = await fetch(`${base}/api/entries/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
  return { status: response.status, body: await response.json() }
}

it('imports the supplied sample as NULL and retains every original value without exposing metadata', async () => {
  assert.deepEqual((await request({ csv })).body, { imported: 1, skipped: 0, total: 1 })
  const row = getDb().prepare('SELECT * FROM entries').get()
  assert.equal(row.item, null)
  assert.equal(row.date, '2026-12-28')
  assert.equal(row.spent, 7000)
  assert.equal(row.recovered, 28000)
  assert.equal(row.source, 'csv')
  const original = JSON.parse(row.csv_metadata)
  assert.deepEqual(Object.keys(original).sort(), [...CSV_COLUMNS].sort())
  assert.equal(original['機種'], '')
  assert.equal(original['収支'], '21000')
  assert.equal(original['稼働時間'], '0.0')
  assert.equal(original['時給'], '0.0')
  const entry = getEntry(user.id, row.id)
  assert.equal(entry.balance, 21000)
  assert.equal(entry.csv_metadata, undefined)
  assert.equal(entry.csv_fingerprint, undefined)
  const summary = getMonthlySummary(user.id, '2026-12')
  assert.equal(summary.balance, 21000)
  assert.equal(summary.byItem[0].item, null)
})

it('preserves quoted commas, escaped quotes, newlines, extra columns and original balance independently', () => {
  const content = `${header},追加列\n2026/12/28,001,店舗,会社,002,"機種, ""特別""",種別,003,7000,28000,99999,"メモ\n続き",1.5,14000,保持\n`
  assert.equal(importCsv(user.id, `\uFEFF${content}`).imported, 1)
  const row = getDb().prepare('SELECT * FROM entries').get()
  assert.equal(row.item, '機種, "特別"')
  assert.equal(row.memo, 'メモ\n続き')
  const metadata = JSON.parse(row.csv_metadata)
  assert.equal(metadata['店舗コード'], '001')
  assert.equal(metadata['機種コード'], '002')
  assert.equal(metadata['追加列'], '保持')
  assert.equal(metadata['収支'], '99999')
  assert.equal(getEntry(user.id, row.id).balance, 21000)
})

it('skips duplicate rows per user, including after edits, but allows reimport after deletion', async () => {
  assert.deepEqual(importCsv(user.id, `${header}\n${sample}\n${sample}`), { imported: 1, skipped: 1, total: 2 })
  const row = getDb().prepare('SELECT * FROM entries').get()
  updateEntry(user.id, row.id, { item: null, spent: 1, recovered: 2, memo: '編集', date: '2026-12-28' })
  assert.deepEqual(importCsv(user.id, csv), { imported: 0, skipped: 1, total: 1 })
  assert.equal(getDb().prepare('SELECT csv_metadata FROM entries').get().csv_metadata, row.csv_metadata)
  const other = await createUser({ name: 'Other', loginId: 'other', password: 'password123' })
  assert.equal(importCsv(other.id, csv).imported, 1)
  const reversed = `${[...CSV_COLUMNS].reverse().join(',')}\n${CSV_COLUMNS.map((column) => JSON.parse(row.csv_metadata)[column]).reverse().join(',')}`
  assert.equal(importCsv(user.id, reversed).skipped, 1)
  deleteEntry(user.id, row.id)
  assert.equal(importCsv(user.id, csv).imported, 1)
})

it('rejects invalid files atomically with a row number and enforces limits', async () => {
  const invalidRows = [
    sample.replace('2026/12/28', '2026/02/30'),
    sample.replace('7000,28000', '-1,28000'),
    sample.replace('7000,28000', '0,0'),
    sample.replace('7000,28000', '1000000001,28000'),
  ]
  for (const invalid of invalidRows) {
    const result = await request({ csv: `${header}\n${sample}\n${invalid}` })
    assert.equal(result.status, 400)
    assert.match(result.body.error.message, /3 行目/)
  }
  for (const invalid of [header, '日付,機種\n2026/12/28,機種', `${header}\n"broken`,
    `${header}\n${Array(5001).fill(sample).join('\n')}`, 'a'.repeat(MAX_CSV_BYTES + 1)]) {
    assert.throws(() => importCsv(user.id, invalid), { code: 'VALIDATION_ERROR' })
  }
  assert.equal(getDb().prepare('SELECT COUNT(*) AS count FROM entries').get().count, 0)
})

it('requires authentication and leaves regular entry validation unchanged', async () => {
  assert.equal((await request({ csv }, null)).status, 401)
  assert.throws(() => createEntry(user.id, { item: null, spent: 1, recovered: 0, date: '2026-12-28' }),
    { code: 'VALIDATION_ERROR' })
})

it('preserves machine names beyond 30 characters on import and edit without relaxing manual entries', () => {
  for (const length of [30, 31, 120]) {
    const machine = '機'.repeat(length)
    const row = ['2026/12/28', '', '', '', '', machine, '', '', '7000', '28000', '21000', '', '0.0', '0.0']
    assert.equal(importCsv(user.id, `${header}\n${row.join(',')}`).imported, 1)
    const stored = getDb().prepare('SELECT * FROM entries WHERE item = ?').get(machine)
    assert.equal(stored.item, machine)
    assert.equal(JSON.parse(stored.csv_metadata)['機種'], machine)
    const input = { item: machine, spent: 7000, recovered: 28000, memo: '編集', date: '2026-12-28' }
    assert.equal(updateEntry(user.id, stored.id, input).item, machine)
    assert.equal(getDb().prepare('SELECT csv_metadata FROM entries WHERE id = ?').get(stored.id).csv_metadata, stored.csv_metadata)
    if (length > 30) {
      assert.throws(() => createEntry(user.id, input), { code: 'VALIDATION_ERROR' })
    }
  }
})

it('accepts imports larger than the default JSON body limit', async () => {
  const content = `${header}\n${Array(1500).fill(sample).join('\n')}`
  assert.ok(Buffer.byteLength(JSON.stringify({ csv: content })) > 100 * 1024)
  const result = await request({ csv: content })
  assert.equal(result.status, 200)
  assert.deepEqual(result.body, { imported: 1, skipped: 1499, total: 1500 })
})

it('migrates existing NOT NULL entries without losing data or their user/date index', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iem-csv-'))
  const file = path.join(dir, 'legacy.db')
  const legacy = new DatabaseSync(file)
  legacy.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, login_id TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, discord_user_id TEXT UNIQUE, created_at TEXT NOT NULL);
    INSERT INTO users VALUES ('old', 'Old', 'old', 'hash', NULL, '2026-12-01');
    CREATE TABLE entries (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item TEXT NOT NULL, spent INTEGER NOT NULL DEFAULT 0 CHECK(spent >= 0),
      recovered INTEGER NOT NULL DEFAULT 0 CHECK(recovered >= 0), memo TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'web', created_at TEXT NOT NULL);
    CREATE INDEX idx_entries_user_date ON entries(user_id, date);
    INSERT INTO entries VALUES ('entry', 'old', 'Existing', 10, 20, 'memo', '2026-12-28', 'web', '2026-12-28');
  `)
  legacy.close()
  let migrated
  try {
    migrated = openDb(file)
    assert.equal(migrated.prepare('SELECT item FROM entries').get().item, 'Existing')
    assert.equal(migrated.prepare('PRAGMA table_info(entries)').all().find((column) => column.name === 'item').notnull, 0)
    assert.ok(migrated.prepare('PRAGMA index_list(entries)').all().some((index) => index.name === 'idx_entries_user_date'))
    assert.equal(migrated.prepare('PRAGMA foreign_key_check').all().length, 0)
    setDb(migrated)
    assert.equal(importCsv('old', csv).imported, 1)
    assert.equal(migrated.prepare('SELECT COUNT(*) AS count FROM entries').get().count, 2)
  } finally {
    migrated?.close()
    fs.rmSync(file)
    fs.rmdirSync(dir)
  }
})
