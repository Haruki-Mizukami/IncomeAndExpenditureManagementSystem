import { createHash, randomUUID } from 'node:crypto'
import { parse } from 'csv-parse/sync'
import { getDb } from '../db.js'
import { AppError, validationError } from '../utils/errors.js'
import { parseEntryInput } from './entryService.js'

export const CSV_COLUMNS = [
  '日付', '店舗コード', '店舗', 'メーカー', '機種コード', '機種', '種別', '台番号',
  '投資額', '回収額', '収支', 'メモ', '稼働時間', '時給',
]
export const MAX_CSV_BYTES = 5 * 1024 * 1024
const MAX_CSV_ROWS = 5000

export const importCsv = (userId, csv) => {
  if (typeof csv !== 'string' || !csv.trim()) throw validationError('CSV ファイルが空です')
  if (Buffer.byteLength(csv, 'utf8') > MAX_CSV_BYTES) {
    throw validationError('CSV は 5 MiB 以下にしてください')
  }
  let records
  try {
    records = parse(csv, { bom: true, skip_empty_lines: true, info: true, max_record_size: MAX_CSV_BYTES })
  } catch (error) {
    if (error.code?.startsWith('CSV_')) {
      throw validationError(`CSV の形式が不正です（${error.lines ?? '?'} 行目）: ${error.message}`)
    }
    throw error
  }
  const headers = records.shift()?.record
  if (!headers || CSV_COLUMNS.some((column) => !headers.includes(column)) ||
      new Set(headers).size !== headers.length || headers.some((header) => !header)) {
    throw validationError(`CSV のヘッダーには次の列を重複なく指定してください: ${CSV_COLUMNS.join(',')}`)
  }
  if (records.length === 0 || records.length > MAX_CSV_ROWS) {
    throw validationError(`CSV のデータは 1〜${MAX_CSV_ROWS} 行にしてください`)
  }
  const entries = records.map(({ record, info }) => {
    const metadata = Object.fromEntries(headers.map((header, index) => [header, record[index]]))
    try {
      for (const column of ['投資額', '回収額']) {
        if (!/^\d+$/.test(metadata[column].trim())) {
          throw validationError(`${column}は 0 以上の整数で指定してください`)
        }
      }
      const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(metadata['日付'].trim())
      if (!match) throw validationError('日付は YYYY/MM/DD または YYYY-MM-DD で指定してください')
      const entry = parseEntryInput({
        date: `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`,
        item: metadata['機種'].trim() || null,
        spent: metadata['投資額'].trim(),
        recovered: metadata['回収額'].trim(),
        memo: metadata['メモ'],
      }, { allowNullItem: true, allowLongItem: true })
      // 列の並びが変わっても同じ元データなら再取り込みしない。
      const original = JSON.stringify(Object.fromEntries(Object.keys(metadata).sort().map((key) => [key, metadata[key]])))
      return { ...entry, original, fingerprint: createHash('sha256').update(original).digest('hex') }
    } catch (error) {
      if (error instanceof AppError) {
        throw validationError(`${info.lines} 行目: ${error.message}`)
      }
      throw error
    }
  })
  const db = getDb()
  const insert = db.prepare(`
    INSERT INTO entries (id, user_id, item, spent, recovered, memo, date, source, created_at, csv_metadata, csv_fingerprint)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'csv', ?, ?, ?)
    ON CONFLICT(user_id, csv_fingerprint) DO NOTHING
  `)
  let imported = 0
  db.exec('BEGIN IMMEDIATE')
  try {
    for (const entry of entries) {
      imported += Number(insert.run(randomUUID(), userId, entry.item, entry.spent, entry.recovered,
        entry.memo, entry.date, new Date().toISOString(), entry.original, entry.fingerprint).changes)
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return { imported, skipped: entries.length - imported, total: entries.length }
}
