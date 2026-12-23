import { REST, Routes } from 'discord.js'
import { config } from '../config.js'
import { commands } from './commands.js'

/**
 * スラッシュコマンドを Discord に登録する（コマンド定義を変えたら再実行）。
 *   DISCORD_GUILD_ID あり: そのサーバーにだけ登録（即時反映、開発向け）
 *   DISCORD_GUILD_ID なし: グローバル登録（DM・全サーバーで利用可、反映に時間がかかる場合あり）
 */
const { token, clientId, guildId } = config.discord
if (!token || !clientId) {
  console.error('DISCORD_TOKEN と DISCORD_CLIENT_ID を backend/.env に設定してください')
  process.exit(1)
}

const rest = new REST().setToken(token)
const body = commands.map((c) => c.toJSON())
const route = guildId
  ? Routes.applicationGuildCommands(clientId, guildId)
  : Routes.applicationCommands(clientId)

await rest.put(route, { body })
console.log(`Registered ${body.length} commands ${guildId ? `to guild ${guildId}` : 'globally'}`)
