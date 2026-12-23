import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, setDb } from '../src/db.js'
import { createUser, findUserById, issueDiscordLinkCode } from '../src/services/userService.js'
import { listTransactionsByMonth } from '../src/services/transactionService.js'
import { runCommand } from '../src/discord/handlers.js'
import { compactAmount, renderTextCalendar } from '../src/discord/format.js'
import { commands } from '../src/discord/commands.js'

const opts = (values) => (key) => values[key] ?? null

let alice

beforeEach(async () => {
  setDb(openDb(':memory:'))
  alice = await createUser({ name: 'Alice', email: 'alice@example.com', password: 'password123' })
})

const link = (user, discordId) => {
  const { code } = issueDiscordLinkCode(user.id)
  return runCommand('link', opts({ code: code.toLowerCase() }), discordId)
}

describe('discord commands', () => {
  it('asks unlinked users to link first', () => {
    const reply = runCommand('expense', opts({ amount: 100, category: '食費' }), 'discord-1')
    assert.match(reply.content, /連携されていません/)
  })

  it('links with a one-time code (case-insensitive) and rejects reuse', () => {
    const { code } = issueDiscordLinkCode(alice.id)
    const reply = runCommand('link', opts({ code: ` ${code.toLowerCase()} ` }), 'discord-1')
    assert.match(reply.content, /連携しました/)
    assert.equal(findUserById(alice.id).discord_user_id, 'discord-1')

    const reuse = runCommand('link', opts({ code }), 'discord-2')
    assert.match(reuse.content, /有効期限/)
  })

  it('rejects expired codes', () => {
    const { code } = issueDiscordLinkCode(alice.id, Date.now() - 11 * 60 * 1000)
    const reply = runCommand('link', opts({ code }), 'discord-1')
    assert.match(reply.content, /有効期限/)
  })

  it('does not let one Discord account link to two users', async () => {
    const bob = await createUser({ name: 'Bob', email: 'bob@example.com', password: 'password123' })
    link(alice, 'discord-1')
    const reply = link(bob, 'discord-1')
    assert.match(reply.content, /別の Web アカウント/)
  })

  it('records expense/income into the linked account and undoes', () => {
    link(alice, 'discord-1')
    const reply = runCommand(
      'expense',
      opts({ amount: 1200, category: '食費', memo: 'ランチ', date: '2026-12-01' }),
      'discord-1',
    )
    assert.equal(reply.embeds[0].title, '支出を記録しました')
    runCommand('income', opts({ amount: 5000, category: '副業', date: '2026-12-02' }), 'discord-1')

    const txs = listTransactionsByMonth(alice.id, '2026-12')
    assert.equal(txs.length, 2)
    assert.equal(txs[0].source, 'discord')

    const summary = runCommand('summary', opts({ month: '2026-12' }), 'discord-1')
    assert.equal(summary.embeds[0].fields[2].value, '+¥3,800')

    const undo = runCommand('undo', opts({}), 'discord-1')
    assert.match(undo.content, /副業/)
    assert.equal(listTransactionsByMonth(alice.id, '2026-12').length, 1)
  })

  it('reports validation errors instead of throwing', () => {
    link(alice, 'discord-1')
    const reply = runCommand('expense', opts({ amount: 100, category: '食費', date: '2026/12/01' }), 'discord-1')
    assert.match(reply.content, /入力内容が正しくありません/)
    const month = runCommand('calendar', opts({ month: '202612' }), 'discord-1')
    assert.match(month.content, /YYYY-MM/)
  })

  it('unlinks', () => {
    link(alice, 'discord-1')
    assert.match(runCommand('unlink', opts({}), 'discord-1').content, /解除しました/)
    assert.equal(findUserById(alice.id).discord_user_id, null)
  })

  it('builds valid command definitions', () => {
    const names = commands.map((c) => c.toJSON().name)
    assert.deepEqual(names, ['link', 'unlink', 'expense', 'income', 'summary', 'calendar', 'day', 'undo'])
  })
})

describe('format', () => {
  it('compacts amounts', () => {
    assert.equal(compactAmount(980), '+980')
    assert.equal(compactAmount(-1200), '-1.2k')
    assert.equal(compactAmount(-2000), '-2k')
    assert.equal(compactAmount(12345), '+12k')
    assert.equal(compactAmount(1_500_000), '+1.5M')
  })

  it('renders a text calendar starting on the right weekday', () => {
    // 2026-12-01 は火曜日
    const text = renderTextCalendar('2026-12', { '2026-12-01': { income: 0, expense: 1200 } })
    const lines = text.split('\n')
    assert.match(lines[0], /^\s*Sun\s+Mon\s+Tue/)
    assert.equal(lines[1].indexOf('1'), lines[0].indexOf('Tue') + 2)
    assert.match(lines[2], /-1\.2k/)
    assert.match(text, /31/)
  })
})
