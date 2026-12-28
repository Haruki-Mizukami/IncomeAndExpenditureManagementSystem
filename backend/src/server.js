import { createApp } from './app.js'
import { config, jwtSecretProblem } from './config.js'
import { getDb } from './db.js'
import { startDiscordBot } from './discord/bot.js'

const secretProblem = jwtSecretProblem(config.jwtSecret)
if (secretProblem) {
  if (config.isProduction) {
    console.error(`Refusing to start: ${secretProblem}. Set a long random JWT_SECRET in backend/.env.`)
    process.exit(1)
  }
  console.warn(`Warning: ${secretProblem}. This is only acceptable for local development.`)
}

getDb() // 起動時にスキーマを適用

createApp().listen(config.port, () => {
  console.log(`API server listening on http://localhost:${config.port}`)
})

if (config.discord.token) {
  startDiscordBot().catch((err) => {
    console.error('Failed to start Discord bot:', err)
  })
} else {
  console.log('DISCORD_TOKEN is not set: Discord bot is disabled')
}
