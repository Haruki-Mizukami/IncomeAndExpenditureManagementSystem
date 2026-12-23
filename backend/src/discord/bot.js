import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js'
import { config } from '../config.js'
import { runCommand } from './handlers.js'

/**
 * Discord Bot を起動する。
 * スラッシュコマンドのみを扱うので、必要な Gateway Intent は Guilds だけ。
 * 返信はすべて ephemeral（実行者にしか見えない）。
 */
export const startDiscordBot = async () => {
  const client = new Client({ intents: [GatewayIntentBits.Guilds] })

  client.once(Events.ClientReady, (c) => {
    console.log(`Discord bot logged in as ${c.user.tag}`)
  })

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return

    try {
      const reply = runCommand(
        interaction.commandName,
        (key) => interaction.options.get(key)?.value ?? null,
        interaction.user.id,
      )
      await interaction.reply({ ...reply, flags: MessageFlags.Ephemeral })
    } catch (err) {
      console.error(`Discord command /${interaction.commandName} failed:`, err)
      const payload = { content: '⚠️ エラーが発生しました。時間をおいて再度お試しください。', flags: MessageFlags.Ephemeral }
      if (interaction.replied || interaction.deferred) await interaction.followUp(payload)
      else await interaction.reply(payload)
    }
  })

  await client.login(config.discord.token)
  return client
}
