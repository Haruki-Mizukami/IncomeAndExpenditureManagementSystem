// 招待 URL を発行する: node src/invite.js <ログイン ID>
import { config } from './config.js'
import { createInvite } from './services/inviteService.js'

const loginId = process.argv[2]
if (!loginId) {
  console.error('Usage: npm run invite -- <login-id>')
  process.exit(1)
}

try {
  const invite = createInvite(loginId)
  const expires = new Date(invite.expiresAt).toLocaleString('ja-JP', { timeZone: config.timeZone })
  console.log(`ID:       ${invite.loginId}`)
  // トークンは # 以降に置く（サーバーに送られないので、アクセスログに残らない）
  console.log(`招待 URL: ${config.webBaseUrl.replace(/\/+$/, '')}/register#${invite.token}`)
  console.log(`有効期限: ${expires}（1 回限り）`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
