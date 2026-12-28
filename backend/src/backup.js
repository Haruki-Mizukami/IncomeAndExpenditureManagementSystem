// SQLite DB のバックアップを作る: node src/backup.js [出力先フォルダ]
// サーバーが動いたままでも、書き込み途中の状態にならない一貫したコピーを作る（VACUUM INTO）。
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { config } from './config.js'

const outDir = path.resolve(process.argv[2] || './backups')
const source = path.resolve(config.dbPath)

if (!fs.existsSync(source)) {
  console.error(`Database not found: ${source}`)
  process.exit(1)
}

fs.mkdirSync(outDir, { recursive: true })
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
const target = path.join(outDir, `app-${stamp}.db`)

const db = new DatabaseSync(source, { readOnly: true })
try {
  db.prepare('VACUUM INTO ?').run(target)
} finally {
  db.close()
}
console.log(`Backup written: ${target}`)
