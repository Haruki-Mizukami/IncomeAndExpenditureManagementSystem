import {
  ApplicationIntegrationType,
  InteractionContextType,
  SlashCommandBuilder,
} from 'discord.js'
import { CATEGORIES } from '../constants/categories.js'

/**
 * サーバー内・Bot との DM・（ユーザーインストール時は）任意の場所で使えるようにする。
 * 返信はすべて本人にだけ見える（ephemeral）ので、共有チャンネルでも金額は漏れない。
 */
const base = (name, description) =>
  new SlashCommandBuilder()
    .setName(name)
    .setDescription(description)
    .setIntegrationTypes(
      ApplicationIntegrationType.GuildInstall,
      ApplicationIntegrationType.UserInstall,
    )
    .setContexts(
      InteractionContextType.Guild,
      InteractionContextType.BotDM,
      InteractionContextType.PrivateChannel,
    )

const transactionCommand = (name, description, categories) =>
  base(name, description)
    .addIntegerOption((o) =>
      o.setName('amount').setDescription('金額（円）').setRequired(true).setMinValue(1).setMaxValue(1_000_000_000),
    )
    .addStringOption((o) =>
      o
        .setName('category')
        .setDescription('カテゴリ')
        .setRequired(true)
        .addChoices(...categories.map((c) => ({ name: c, value: c }))),
    )
    .addStringOption((o) => o.setName('memo').setDescription('メモ').setMaxLength(200))
    .addStringOption((o) =>
      o.setName('date').setDescription('日付 YYYY-MM-DD（省略時は今日）').setMinLength(10).setMaxLength(10),
    )

const monthOption = (o) =>
  o.setName('month').setDescription('対象月 YYYY-MM（省略時は今月）').setMinLength(7).setMaxLength(7)

export const commands = [
  base('link', 'Web アカウントと Discord を連携します').addStringOption((o) =>
    o.setName('code').setDescription('Web の「Discord 連携」画面で発行したコード').setRequired(true),
  ),
  base('unlink', 'Web アカウントとの連携を解除します'),
  transactionCommand('expense', '支出を記録します', CATEGORIES.expense),
  transactionCommand('income', '収入を記録します', CATEGORIES.income),
  base('summary', '月の収支サマリーを表示します').addStringOption(monthOption),
  base('calendar', '月の収支をカレンダー形式で表示します').addStringOption(monthOption),
  base('day', '指定日の収支一覧を表示します').addStringOption((o) =>
    o.setName('date').setDescription('日付 YYYY-MM-DD（省略時は今日）').setMinLength(10).setMaxLength(10),
  ),
  base('undo', '最後に登録した収支を取り消します'),
]
