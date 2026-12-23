import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, setDb } from '../src/db.js'
import { createUser, findUserById, issueDiscordLinkCode } from '../src/services/userService.js'
import { listEntriesByMonth } from '../src/services/entryService.js'
import { createItem, listItems } from '../src/services/itemService.js'
import { runAutocomplete, runCommand } from '../src/discord/handlers.js'
import { compactAmount, recoveryRate, renderTextCalendar } from '../src/discord/format.js'
import { commands } from '../src/discord/commands.js'

const run = (name, options = {}, discordUserId = 'discord-1', subcommand = null) =>
  runCommand({ name, subcommand, getOption: (key) => options[key] ?? null, discordUserId })

let alice

beforeEach(async () => {
  setDb(openDb(':memory:'))
  alice = await createUser({ name: 'Alice', email: 'alice@example.com', password: 'password123' })
})

const link = (user, discordId) => {
  const { code } = issueDiscordLinkCode(user.id)
  return run('link', { code: code.toLowerCase() }, discordId)
}

describe('discord commands', () => {
  it('asks unlinked users to link first (privately)', () => {
    const reply = run('record', { item: 'A店', spent: 100, recovered: 0 })
    assert.match(reply.content, /連携されていません/)
    assert.equal(reply.ephemeral, true)
  })

  it('links with a one-time code (case-insensitive) and rejects reuse', () => {
    const { code } = issueDiscordLinkCode(alice.id)
    const reply = run('link', { code: ` ${code.toLowerCase()} ` })
    assert.match(reply.content, /連携しました/)
    assert.equal(reply.ephemeral, true)
    assert.equal(findUserById(alice.id).discord_user_id, 'discord-1')

    assert.match(run('link', { code }, 'discord-2').content, /有効期限/)
  })

  it('rejects expired codes', () => {
    const { code } = issueDiscordLinkCode(alice.id, Date.now() - 11 * 60 * 1000)
    assert.match(run('link', { code }).content, /有効期限/)
  })

  it('does not let one Discord account link to two users', async () => {
    const bob = await createUser({ name: 'Bob', email: 'bob@example.com', password: 'password123' })
    link(alice, 'discord-1')
    assert.match(link(bob, 'discord-1').content, /別の Web アカウント/)
  })

  it('records publicly with free-text items, summarizes and undoes', () => {
    link(alice, 'discord-1')
    const reply = run('record', { item: 'A店', spent: 10000, recovered: 25000, memo: '好調', date: '2026-12-01' })
    assert.equal(reply.ephemeral, undefined, 'record replies are visible to the channel')
    assert.equal(reply.embeds[0].author.name, 'Alice')
    assert.match(reply.embeds[0].title, /A店\s+\+¥15,000/)
    run('record', { item: '未登録の項目', spent: 8000, recovered: 0, date: '2026-12-02' })

    const entries = listEntriesByMonth(alice.id, '2026-12')
    assert.equal(entries.length, 2)
    assert.equal(entries[0].source, 'discord')

    const summary = run('summary', { month: '2026-12' })
    assert.equal(summary.ephemeral, undefined)
    assert.match(summary.embeds[0].fields[2].value, /^\+¥7,000（回収率 138\.9%）$/)
    assert.match(summary.embeds[0].fields[3].value, /\*\*A店\*\*（1 回）/)

    const calendar = run('calendar', { month: '2026-12' })
    assert.match(calendar.embeds[0].description, /\+15k/)
    assert.match(calendar.embeds[0].description, /-8k/)

    const undo = run('undo')
    assert.match(undo.content, /未登録の項目/)
    assert.equal(listEntriesByMonth(alice.id, '2026-12').length, 1)
  })

  it('manages items privately and suggests them via autocomplete', () => {
    link(alice, 'discord-1')
    const added = run('item', { name: 'A店' }, 'discord-1', 'add')
    assert.match(added.content, /登録しました/)
    assert.equal(added.ephemeral, true)
    run('item', { name: 'B店' }, 'discord-1', 'add')
    createItem(alice.id, 'パチンコ')
    assert.match(run('item', { name: 'A店' }, 'discord-1', 'add').content, /すでに登録/)

    run('record', { item: 'B店', spent: 1000, recovered: 0, date: '2026-12-01' })
    assert.deepEqual(
      runAutocomplete({ discordUserId: 'discord-1', value: '' }).map((c) => c.value),
      ['B店', 'A店', 'パチンコ'],
      'most used first',
    )
    assert.deepEqual(runAutocomplete({ discordUserId: 'discord-1', value: 'a' }).map((c) => c.value), ['A店'])
    assert.deepEqual(runAutocomplete({ discordUserId: 'unknown', value: '' }), [])

    assert.match(run('item', {}, 'discord-1', 'list').content, /B店（1 回）/)
    assert.match(run('item', { name: 'B店' }, 'discord-1', 'remove').content, /削除しました/)
    assert.deepEqual(listItems(alice.id).map((i) => i.name), ['A店', 'パチンコ'])
    assert.equal(listEntriesByMonth(alice.id, '2026-12').length, 1, 'records remain after removing an item')
  })

  it('reports validation errors privately instead of throwing', () => {
    link(alice, 'discord-1')
    const zero = run('record', { item: 'A店', spent: 0, recovered: 0 })
    assert.match(zero.content, /入力内容が正しくありません/)
    assert.equal(zero.ephemeral, true)
    assert.match(run('record', { item: 'A店', spent: 1, recovered: 0, date: '2026/12/01' }).content, /入力内容/)
    assert.match(run('calendar', { month: '202612' }).content, /YYYY-MM/)
  })

  it('unlinks', () => {
    link(alice, 'discord-1')
    assert.match(run('unlink').content, /解除しました/)
    assert.equal(findUserById(alice.id).discord_user_id, null)
  })

  it('builds valid command definitions', () => {
    const names = commands.map((c) => c.toJSON().name)
    assert.deepEqual(names, ['link', 'unlink', 'record', 'item', 'summary', 'calendar', 'day', 'undo', 'total'])
  })
})

describe('format', () => {
  it('compacts amounts', () => {
    assert.equal(compactAmount(0), '±0')
    assert.equal(compactAmount(980), '+980')
    assert.equal(compactAmount(-1200), '-1.2k')
    assert.equal(compactAmount(-2000), '-2k')
    assert.equal(compactAmount(12345), '+12k')
    assert.equal(compactAmount(1_500_000), '+1.5M')
  })

  it('computes recovery rate', () => {
    assert.equal(recoveryRate(0, 100), null)
    assert.equal(recoveryRate(3000, 1000), 33.3)
  })

  it('renders a text calendar starting on the right weekday', () => {
    // 2026-12-01 は火曜日
    const text = renderTextCalendar('2026-12', { '2026-12-01': { spent: 1200, recovered: 0, balance: -1200 } })
    const lines = text.split('\n')
    assert.match(lines[0], /^\s*Sun\s+Mon\s+Tue/)
    assert.equal(lines[1].indexOf('1'), lines[0].indexOf('Tue') + 2)
    assert.match(lines[2], /-1\.2k/)
    assert.match(text, /31/)
  })
})
