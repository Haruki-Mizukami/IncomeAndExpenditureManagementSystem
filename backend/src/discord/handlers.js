import { config } from '../config.js'
import { AppError } from '../utils/errors.js'
import { currentMonth, isValidDate, isValidMonth, today } from '../utils/date.js'
import {
  consumeDiscordLinkCode,
  findUserByDiscordId,
  unlinkDiscordByDiscordId,
} from '../services/userService.js'
import {
  createTransaction,
  deleteTransaction,
  findLatestTransaction,
  getMonthlySummary,
  listTransactionsByDate,
} from '../services/transactionService.js'
import { formatSignedYen, formatTransactionLine, formatYen, renderTextCalendar } from './format.js'

const COLOR = { income: 0x16a34a, expense: 0xdc2626, neutral: 0x2563eb }

const ERROR_MESSAGES = {
  INVALID_LINK_CODE: 'コードが正しくないか、有効期限（10 分）が切れています。Web で再発行してください。',
  DISCORD_ALREADY_LINKED: 'この Discord アカウントは別の Web アカウントと連携済みです。先に /unlink してください。',
  VALIDATION_ERROR: '入力内容が正しくありません。',
  NOT_FOUND: '対象のデータが見つかりませんでした。',
}

const notLinkedReply = () => ({
  content:
    'まだ Web アカウントと連携されていません。\n' +
    `1. ${config.webBaseUrl}/discord を開いてログイン\n` +
    '2. 「連携コードを発行」を押す\n' +
    '3. ここで `/link code:<コード>` を実行',
})

const calendarUrl = (month) => `${config.webBaseUrl}/calendar?month=${month}`

/**
 * スラッシュコマンドを実行し、返信内容（content / embeds）を返す。
 * discord.js に依存しないので単体テストできる。
 *
 * @param {string} name コマンド名
 * @param {(key: string) => (string|number|null)} getOption オプション取得関数
 * @param {string} discordUserId 実行者の Discord ユーザー ID
 */
export const runCommand = (name, getOption, discordUserId) => {
  try {
    if (name === 'link') {
      const user = consumeDiscordLinkCode(getOption('code'), discordUserId)
      return { content: `✅ ${user.name} さんのアカウントと連携しました。\`/expense\` や \`/income\` で記録できます。` }
    }

    if (name === 'unlink') {
      return {
        content: unlinkDiscordByDiscordId(discordUserId)
          ? '連携を解除しました。'
          : 'この Discord アカウントは連携されていません。',
      }
    }

    const user = findUserByDiscordId(discordUserId)
    if (!user) return notLinkedReply()

    switch (name) {
      case 'expense':
      case 'income':
        return recordTransaction(user, name, getOption)
      case 'summary':
        return summaryReply(user, getOption('month'))
      case 'calendar':
        return calendarReply(user, getOption('month'))
      case 'day':
        return dayReply(user, getOption('date'))
      case 'undo':
        return undoReply(user)
      default:
        return { content: `不明なコマンドです: ${name}` }
    }
  } catch (err) {
    if (err instanceof AppError) {
      const message = ERROR_MESSAGES[err.code] ?? err.message
      return { content: `⚠️ ${message}${err.code === 'VALIDATION_ERROR' ? `\n(${err.message})` : ''}` }
    }
    throw err
  }
}

const recordTransaction = (user, type, getOption) => {
  const date = getOption('date') ?? today()
  const tx = createTransaction(
    user.id,
    {
      type,
      amount: getOption('amount'),
      category: getOption('category'),
      memo: getOption('memo') ?? '',
      date,
    },
    'discord',
  )
  const summary = getMonthlySummary(user.id, tx.date.slice(0, 7))
  return {
    embeds: [
      {
        title: `${type === 'income' ? '収入' : '支出'}を記録しました`,
        description: formatTransactionLine(tx),
        color: COLOR[type],
        fields: [
          { name: `${summary.month} の収入`, value: formatYen(summary.income), inline: true },
          { name: '支出', value: formatYen(summary.expense), inline: true },
          { name: '収支', value: formatSignedYen(summary.balance), inline: true },
        ],
        footer: { text: '間違えた場合は /undo で取り消せます' },
      },
    ],
  }
}

const resolveMonth = (value) => {
  const month = value ?? currentMonth()
  if (!isValidMonth(month)) throw new AppError(400, 'VALIDATION_ERROR', 'month は YYYY-MM で指定してください')
  return month
}

const summaryReply = (user, monthOption) => {
  const month = resolveMonth(monthOption)
  const summary = getMonthlySummary(user.id, month)
  const categoryLines = (type) =>
    summary.byCategory
      .filter((c) => c.type === type)
      .map((c) => `${c.category}: ${formatYen(c.total)}`)
      .join('\n') || 'なし'

  return {
    embeds: [
      {
        title: `${month} の収支`,
        url: calendarUrl(month),
        color: summary.balance >= 0 ? COLOR.income : COLOR.expense,
        fields: [
          { name: '収入', value: formatYen(summary.income), inline: true },
          { name: '支出', value: formatYen(summary.expense), inline: true },
          { name: '収支', value: formatSignedYen(summary.balance), inline: true },
          { name: '支出の内訳', value: categoryLines('expense') },
          { name: '収入の内訳', value: categoryLines('income') },
        ],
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
        title: `${month} カレンダー（日ごとの収支）`,
        url: calendarUrl(month),
        color: COLOR.neutral,
        description: '```\n' + renderTextCalendar(month, summary.daily) + '\n```',
        fields: [
          { name: '収入', value: formatYen(summary.income), inline: true },
          { name: '支出', value: formatYen(summary.expense), inline: true },
          { name: '収支', value: formatSignedYen(summary.balance), inline: true },
        ],
        footer: { text: 'タイトルのリンクから Web で詳細を確認できます' },
      },
    ],
  }
}

const dayReply = (user, dateOption) => {
  const date = dateOption ?? today()
  if (!isValidDate(date)) throw new AppError(400, 'VALIDATION_ERROR', 'date は YYYY-MM-DD で指定してください')
  const items = listTransactionsByDate(user.id, date)
  const income = items.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const expense = items.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  return {
    embeds: [
      {
        title: `${date} の収支`,
        color: COLOR.neutral,
        description: items.length ? items.map(formatTransactionLine).join('\n') : '記録はありません',
        fields: [
          { name: '収入', value: formatYen(income), inline: true },
          { name: '支出', value: formatYen(expense), inline: true },
        ],
      },
    ],
  }
}

const undoReply = (user) => {
  const latest = findLatestTransaction(user.id)
  if (!latest) return { content: '取り消せる記録がありません。' }
  deleteTransaction(user.id, latest.id)
  return { content: `🗑️ 取り消しました: ${formatTransactionLine(latest)}` }
}
