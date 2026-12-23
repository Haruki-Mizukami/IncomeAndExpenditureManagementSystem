import { config } from '../config.js'
import { AppError } from '../utils/errors.js'
import { currentMonth, isValidDate, isValidMonth, today } from '../utils/date.js'
import {
  consumeDiscordLinkCode,
  findUserByDiscordId,
  unlinkDiscordByDiscordId,
} from '../services/userService.js'
import {
  createEntry,
  deleteEntry,
  findLatestEntry,
  getMonthlySummary,
  listEntriesByDate,
} from '../services/entryService.js'
import { createItem, deleteItemByName, listItems } from '../services/itemService.js'
import { getCombinedSummary } from '../services/sharedService.js'
import { TOTAL_USER_OPTIONS } from './commands.js'
import { formatEntryLine, formatSignedYen, formatYen, recoveryRate, renderTextCalendar } from './format.js'

const COLOR = { plus: 0x16a34a, minus: 0xdc2626, neutral: 0x2563eb }
const balanceColor = (balance) => (balance >= 0 ? COLOR.plus : COLOR.minus)

const ERROR_MESSAGES = {
  INVALID_LINK_CODE: 'コードが正しくないか、有効期限（10 分）が切れています。Web で再発行してください。',
  DISCORD_ALREADY_LINKED: 'この Discord アカウントは別の Web アカウントと連携済みです。先に /unlink してください。',
  ITEM_EXISTS: 'その項目はすでに登録されています。',
  TOO_MANY_ITEMS: '登録できる項目の上限に達しています。',
  VALIDATION_ERROR: '入力内容が正しくありません。',
  NOT_FOUND: '対象のデータが見つかりませんでした。',
  USER_NOT_SHARED: '指定したメンバーは収支を公開していません。',
}

/**
 * 返信の公開範囲:
 *   記録・カレンダー・サマリーなどの結果 → チャンネルの全員に見える（共有が目的）
 *   連携操作・項目管理・エラー           → 実行した本人だけに見える（ephemeral）
 */
const privateReply = (content) => ({ content, ephemeral: true })

const notLinkedReply = () =>
  privateReply(
    'まだ Web アカウントと連携されていません。\n' +
      `1. ${config.webBaseUrl}/discord を開いてログイン\n` +
      '2. 「連携コードを発行」を押す\n' +
      '3. ここで `/link code:<コード>` を実行',
  )

const calendarUrl = (month) => `${config.webBaseUrl}/calendar?month=${month}`

const totalsFields = ({ spent, recovered, balance }) => {
  const rate = recoveryRate(spent, recovered)
  return [
    { name: '使用金額', value: formatYen(spent), inline: true },
    { name: '回収金額', value: formatYen(recovered), inline: true },
    { name: '収支', value: `${formatSignedYen(balance)}${rate === null ? '' : `（回収率 ${rate}%）`}`, inline: true },
  ]
}

/**
 * スラッシュコマンドを実行し、返信内容を返す。discord.js に依存しないので単体テストできる。
 *
 * @param {object} command
 * @param {string} command.name コマンド名
 * @param {string|null} [command.subcommand] サブコマンド名
 * @param {(key: string) => (string|number|null)} command.getOption オプション取得関数
 * @param {string} command.discordUserId 実行者の Discord ユーザー ID
 * @returns {{content?: string, embeds?: object[], ephemeral?: boolean}}
 */
export const runCommand = ({ name, subcommand = null, getOption, discordUserId }) => {
  try {
    if (name === 'link') {
      const user = consumeDiscordLinkCode(getOption('code'), discordUserId)
      return privateReply(`✅ ${user.name} さんのアカウントと連携しました。\`/record\` で記録できます。`)
    }

    if (name === 'unlink') {
      return privateReply(
        unlinkDiscordByDiscordId(discordUserId) ? '連携を解除しました。' : 'この Discord アカウントは連携されていません。',
      )
    }

    const user = findUserByDiscordId(discordUserId)
    if (!user) return notLinkedReply()

    switch (name) {
      case 'record':
        return recordReply(user, getOption)
      case 'item':
        return itemReply(user, subcommand, getOption)
      case 'summary':
        return summaryReply(user, getOption('month'))
      case 'calendar':
        return calendarReply(user, getOption('month'))
      case 'day':
        return dayReply(user, getOption('date'))
      case 'undo':
        return undoReply(user)
      case 'total':
        return totalReply(user, getOption)
      default:
        return privateReply(`不明なコマンドです: ${name}`)
    }
  } catch (err) {
    if (err instanceof AppError) {
      const message = ERROR_MESSAGES[err.code] ?? err.message
      return privateReply(`⚠️ ${message}${err.code === 'VALIDATION_ERROR' ? `\n(${err.message})` : ''}`)
    }
    throw err
  }
}

/**
 * オートコンプリート候補（項目名）。登録済み項目をよく使う順に、入力中の文字で絞り込む。
 * 候補にない名前もそのまま入力できる。
 * @returns {{name: string, value: string}[]}
 */
export const runAutocomplete = ({ discordUserId, value }) => {
  const user = findUserByDiscordId(discordUserId)
  if (!user) return []
  const query = String(value ?? '').trim().toLowerCase()
  return listItems(user.id)
    .filter((item) => item.name.toLowerCase().includes(query))
    .slice(0, 25)
    .map((item) => ({ name: item.name, value: item.name }))
}

const recordReply = (user, getOption) => {
  const entry = createEntry(
    user.id,
    {
      item: getOption('item'),
      spent: getOption('spent'),
      recovered: getOption('recovered'),
      memo: getOption('memo') ?? '',
      date: getOption('date') ?? today(),
    },
    'discord',
  )
  const summary = getMonthlySummary(user.id, entry.date.slice(0, 7))
  return {
    embeds: [
      {
        author: { name: user.name },
        title: `${entry.item}  ${formatSignedYen(entry.balance)}`,
        description: formatEntryLine(entry),
        color: balanceColor(entry.balance),
        fields: [{ name: `${summary.month} の累計`, value: '\u200b' }, ...totalsFields(summary)],
        footer: { text: '間違えた場合は /undo で取り消せます' },
      },
    ],
  }
}

const itemReply = (user, subcommand, getOption) => {
  if (subcommand === 'add') {
    const item = createItem(user.id, getOption('name'))
    return privateReply(`✅ 項目「${item.name}」を登録しました。/record の候補に表示されます。`)
  }
  if (subcommand === 'remove') {
    deleteItemByName(user.id, getOption('name'))
    return privateReply(`🗑️ 項目「${String(getOption('name')).trim()}」の登録を削除しました（過去の記録は残ります）。`)
  }
  const items = listItems(user.id)
  return privateReply(
    items.length
      ? `登録済みの項目（よく使う順）\n${items.map((i) => `・${i.name}（${i.useCount} 回）`).join('\n')}`
      : 'まだ項目が登録されていません。`/item add name:<項目名>` で登録できます。',
  )
}

const resolveMonth = (value) => {
  const month = value ?? currentMonth()
  if (!isValidMonth(month)) throw new AppError(400, 'VALIDATION_ERROR', 'month は YYYY-MM で指定してください')
  return month
}

const summaryReply = (user, monthOption) => {
  const month = resolveMonth(monthOption)
  const summary = getMonthlySummary(user.id, month)
  const itemLines =
    summary.byItem
      .slice(0, 15)
      .map(
        (i) =>
          `**${i.item}**（${i.count} 回） 使用 ${formatYen(i.spent)} / 回収 ${formatYen(i.recovered)} → ${formatSignedYen(i.balance)}`,
      )
      .join('\n') || '記録はありません'

  return {
    embeds: [
      {
        author: { name: user.name },
        title: `${month} の収支`,
        url: calendarUrl(month),
        color: balanceColor(summary.balance),
        fields: [...totalsFields(summary), { name: '項目別', value: itemLines.slice(0, 1024) }],
      },
    ],
  }
}

const calendarReply = (user, monthOption) => {
  const month = resolveMonth(monthOption)
  const summary = getMonthlySummary(user.id, month)
  return {
    embeds: [
      {
        author: { name: user.name },
        title: `${month} カレンダー（日ごとの収支）`,
        url: calendarUrl(month),
        color: balanceColor(summary.balance),
        description: '```\n' + renderTextCalendar(month, summary.daily) + '\n```',
        fields: totalsFields(summary),
        footer: { text: 'タイトルのリンクから Web で詳細を確認できます' },
      },
    ],
  }
}

const dayReply = (user, dateOption) => {
  const date = dateOption ?? today()
  if (!isValidDate(date)) throw new AppError(400, 'VALIDATION_ERROR', 'date は YYYY-MM-DD で指定してください')
  const entries = listEntriesByDate(user.id, date)
  const spent = entries.reduce((s, e) => s + e.spent, 0)
  const recovered = entries.reduce((s, e) => s + e.recovered, 0)
  return {
    embeds: [
      {
        author: { name: user.name },
        title: `${date} の収支`,
        color: balanceColor(recovered - spent),
        description: entries.length ? entries.map(formatEntryLine).join('\n') : '記録はありません',
        fields: totalsFields({ spent, recovered, balance: recovered - spent }),
      },
    ],
  }
}

/**
 * /total: 全員（公開中のユーザーと自分）または指定したメンバーの収支を合算する。
 * 指定されたメンバーのうち、未連携・非公開の人は除外して注記する。
 */
const totalReply = (viewer, getOption) => {
  const month = resolveMonth(getOption('month'))
  const discordIds = [...new Set(TOTAL_USER_OPTIONS.map((key) => getOption(key)).filter(Boolean))]

  const notes = []
  const userIds = []
  for (const discordId of discordIds) {
    const member = findUserByDiscordId(discordId)
    if (!member) notes.push(`<@${discordId}> は未連携のため除外しました`)
    else if (member.id !== viewer.id && !member.share_enabled) notes.push(`<@${discordId}> は非公開のため除外しました`)
    else userIds.push(member.id)
  }
  if (discordIds.length > 0 && userIds.length === 0) {
    return privateReply(`⚠️ 合算できるメンバーがいません。\n${notes.join('\n')}`)
  }

  const summary = getCombinedSummary(viewer.id, month, userIds)
  const ranking = summary.users
    .slice(0, 20)
    .map(
      (m, i) =>
        `${i + 1}. **${m.name}** ${formatSignedYen(m.balance)}（使用 ${formatYen(m.spent)} / 回収 ${formatYen(m.recovered)}）`,
    )
    .join('\n')
  const scope = `${discordIds.length > 0 ? '指定メンバー' : '全員'} ${summary.users.length} 人`
  const calendar = '```\n' + renderTextCalendar(month, summary.daily) + '\n```'

  return {
    embeds: [
      {
        title: `${month} みんなの収支（${scope}）`,
        url: `${config.webBaseUrl}/shared?month=${month}`,
        color: balanceColor(summary.balance),
        description: [ranking, calendar, ...notes].join('\n\n'),
        fields: totalsFields(summary),
        footer: { text: 'カレンダーは合算の日ごとの収支です。タイトルのリンクから Web で詳細を確認できます' },
      },
    ],
  }
}

const undoReply = (user) => {
  const latest = findLatestEntry(user.id)
  if (!latest) return privateReply('取り消せる記録がありません。')
  deleteEntry(user.id, latest.id)
  return { content: `🗑️ ${user.name} さんの記録を取り消しました: ${formatEntryLine(latest)}` }
}
