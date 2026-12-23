import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js'
import { config } from '../config.js'
import { runAutocomplete, runCommand } from './handlers.js'

/**
 * Discord Bot を起動する。
 * スラッシュコマンドのみを扱うので、必要な Gateway Intent は Guilds だけ。
 * 記録やカレンダーの返信はチャンネルの全員に見える。連携・項目管理・エラーは本人だけに見える。
 */
export const startDiscordBot = async () => {
  const client = new Client({ intents: [GatewayIntentBits.Guilds] })

  client.once(Events.ClientReady, (c) => {
    console.log(`Discord bot logged in as ${c.user.tag}`)
  })

  client.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.isAutocomplete()) {
      try {
        const focused = interaction.options.getFocused(true)
        await interaction.respond(runAutocomplete({ discordUserId: interaction.user.id, value: focused.value }))
      } catch (err) {
        console.error('Autocomplete failed:', err)
      }
      return
    }

    if (!interaction.isChatInputCommand()) return

    try {
      const { ephemeral, ...reply } = runCommand({
        name: interaction.commandName,
        subcommand: interaction.options.getSubcommand(false),
        getOption: (key) => interaction.options.get(key)?.value ?? null,
        discordUserId: interaction.user.id,
      })
      await interaction.reply({ ...reply, ...(ephemeral ? { flags: MessageFlags.Ephemeral } : {}) })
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
