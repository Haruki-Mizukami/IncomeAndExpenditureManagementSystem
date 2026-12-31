import { promoteAdmin } from './services/adminService.js'

if (!process.argv[2]) {
  console.error('Usage: node src/admin.js <login-id>')
  process.exit(1)
}
try {
  const user = promoteAdmin(process.argv[2])
  console.log(`Administrator: ${user.loginId}`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
