import {
  ApplicationIntegrationType,
  InteractionContextType,
  SlashCommandBuilder,
} from 'discord.js'
import { MAX_ITEM_LENGTH } from '../services/entryService.js'

/**
 * サーバー内・Bot との DM・（ユーザーインストール時は）任意の場所で使えるようにする。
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

const amountOption = (name, description) => (o) =>
  o.setName(name).setDescription(description).setRequired(true).setMinValue(0).setMaxValue(1_000_000_000)

/** /total で指定できるメンバー数 */
export const TOTAL_USER_OPTIONS = ['user1', 'user2', 'user3', 'user4', 'user5']

const monthOption = (o) =>
  o.setName('month').setDescription('対象月 YYYY-MM（省略時は今月）').setMinLength(7).setMaxLength(7)

export const commands = [
  base('link', 'Web アカウントと Discord を連携します').addStringOption((o) =>
    o.setName('code').setDescription('Web の「Discord 連携」画面で発行したコード').setRequired(true),
  ),
  base('unlink', 'Web アカウントとの連携を解除します'),
  base('record', '収支を記録します（収支 = 回収金額 - 使用金額）')
    .addStringOption((o) =>
      o
        .setName('item')
        .setDescription('項目名（登録済みの項目が候補に出ます。自由入力も可）')
        .setRequired(true)
        .setMaxLength(MAX_ITEM_LENGTH)
        .setAutocomplete(true),
    )
    .addIntegerOption(amountOption('spent', '使用金額（円）'))
    .addIntegerOption(amountOption('recovered', '回収金額（円）'))
    .addStringOption((o) => o.setName('memo').setDescription('メモ').setMaxLength(200))
    .addStringOption((o) =>
      o.setName('date').setDescription('日付 YYYY-MM-DD（省略時は今日）').setMinLength(10).setMaxLength(10),
    ),
  base('item', 'よく使う項目を管理します')
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('項目を登録します')
        .addStringOption((o) =>
          o.setName('name').setDescription('項目名').setRequired(true).setMaxLength(MAX_ITEM_LENGTH),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('登録した項目を削除します（過去の記録は残ります）')
        .addStringOption((o) =>
          o.setName('name').setDescription('項目名').setRequired(true).setAutocomplete(true),
        ),
    )
    .addSubcommand((s) => s.setName('list').setDescription('登録済みの項目を表示します')),
  base('summary', '月の収支と項目別の内訳を表示します').addStringOption(monthOption),
  base('calendar', '月の収支をカレンダー形式で表示します').addStringOption(monthOption),
  base('day', '指定日の記録を表示します').addStringOption((o) =>
    o.setName('date').setDescription('日付 YYYY-MM-DD（省略時は今日）').setMinLength(10).setMaxLength(10),
  ),
  base('undo', '最後に記録した収支を取り消します'),
  TOTAL_USER_OPTIONS.reduce(
    (builder, key, i) =>
      builder.addUserOption((o) => o.setName(key).setDescription(`合算するメンバー ${i + 1}（全員省略で公開中の全員）`)),
    base('total', '全員または指定したメンバーの収支を合算して表示します').addStringOption(monthOption),
  ),
]
