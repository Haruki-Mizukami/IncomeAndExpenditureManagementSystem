import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { openDb, setDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { DEFAULT_JWT_SECRET, jwtSecretProblem } from '../src/config.js'

describe('serving the built web app', () => {
  let distDir
  let server
  let baseUrl

  before(async () => {
    setDb(openDb(':memory:'))
    distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iem-dist-'))
    fs.mkdirSync(path.join(distDir, 'assets'))
    fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>app</title>')
    fs.writeFileSync(path.join(distDir, 'assets', 'index-abc.js'), 'console.log(1)')
    fs.writeFileSync(path.join(distDir, 'favicon.svg'), '<svg/>')

    server = createApp({ webDistDir: distDir }).listen(0)
    await new Promise((r) => server.once('listening', r))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })

  after(() => {
    server.close()
    fs.rmSync(distDir, { recursive: true, force: true })
  })

  it('returns index.html for the root and for client-side routes', async () => {
    for (const p of ['/', '/calendar', '/shared?month=2026-12']) {
      const res = await fetch(`${baseUrl}${p}`)
      assert.equal(res.status, 200, p)
      assert.match(res.headers.get('content-type'), /text\/html/)
      assert.equal(res.headers.get('cache-control'), 'no-cache')
      assert.match(await res.text(), /<title>app<\/title>/)
    }
  })

  it('serves hashed assets with long caching and 404s missing ones', async () => {
    const res = await fetch(`${baseUrl}/assets/index-abc.js`)
    assert.equal(res.status, 200)
    assert.match(res.headers.get('cache-control'), /immutable/)

    const missing = await fetch(`${baseUrl}/assets/index-old.js`)
    assert.equal(missing.status, 404)
    assert.doesNotMatch(await missing.text(), /<title>app<\/title>/)
  })

  it('serves other static files', async () => {
    const res = await fetch(`${baseUrl}/favicon.svg`)
    assert.equal(res.status, 200)
    assert.equal(await res.text(), '<svg/>')
  })

  it('keeps JSON responses for the API', async () => {
    const health = await fetch(`${baseUrl}/api/health`)
    assert.deepEqual(await health.json(), { ok: true })

    const unknown = await fetch(`${baseUrl}/api/unknown`)
    assert.equal(unknown.status, 404)
    assert.equal((await unknown.json()).error.code, 'NOT_FOUND')
  })

  it('does not serve the web app when dist has no index.html', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iem-empty-'))
    const apiOnly = createApp({ webDistDir: emptyDir }).listen(0)
    await new Promise((r) => apiOnly.once('listening', r))
    try {
      const res = await fetch(`http://127.0.0.1:${apiOnly.address().port}/calendar`)
      assert.equal(res.status, 404)
    } finally {
      apiOnly.close()
      fs.rmSync(emptyDir, { recursive: true, force: true })
    }
  })
})

describe('JWT_SECRET check', () => {
  it('rejects a missing, default or short secret', () => {
    assert.ok(jwtSecretProblem(''))
    assert.ok(jwtSecretProblem(undefined))
    assert.ok(jwtSecretProblem(DEFAULT_JWT_SECRET))
    assert.ok(jwtSecretProblem('short-secret'))
  })

  it('accepts a long random secret', () => {
    assert.equal(jwtSecretProblem('x'.repeat(32)), null)
  })
})
