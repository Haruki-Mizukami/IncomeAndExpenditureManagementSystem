import { useState, type FormEvent } from 'react'
import { Button, Card, ErrorMessage, Field, Input, Select } from '@/shared/components'
import { getErrorMessage } from '@/shared/services/apiClient'
import { entriesService } from '../services/entriesService'

const MAX_FILE_BYTES = 5 * 1024 * 1024

export const CsvImport = ({ onImported }: { onImported: () => Promise<void> }) => {
  const [file, setFile] = useState<File | null>(null)
  const [encoding, setEncoding] = useState('utf-8')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const handleImport = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setMessage(null)
    if (!file || file.size > MAX_FILE_BYTES) {
      setError('5 MiB 以下の CSV ファイルを選択してください')
      return
    }
    setBusy(true)
    try {
      const bytes = await file.arrayBuffer()
      let csv: string
      try {
        csv = new TextDecoder(encoding, { fatal: true }).decode(bytes)
      } catch (decodeError) {
        if (!(decodeError instanceof TypeError)) throw decodeError
        setError('文字コードが一致しません。UTF-8 または Shift_JIS を選び直してください')
        return
      }
      const result = await entriesService.importCsv(csv)
      setMessage(`${result.imported} 件取り込み、${result.skipped} 件重複スキップしました`)
      await onImported()
    } catch (e) {
      setError(getErrorMessage(e, 'CSV の取り込みに失敗しました'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <details>
        <summary className="cursor-pointer font-semibold">CSV 取り込み</summary>
        <form onSubmit={handleImport} className="mt-3 space-y-3" aria-label="CSV 取り込み">
          <p className="text-sm text-slate-500">
            日付・機種・投資額・回収額・メモを自分の記録に取り込みます。
            機種の空欄は項目なしで保存し、その他の列も元データとして非表示で保持します。
            同一の元データはスキップします。5 MiB・5,000 行まで。
          </p>
          <Field label="CSV ファイル">
            <Input type="file" accept=".csv,text/csv" required disabled={busy}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null)
                setMessage(null)
                setError(null)
              }} />
          </Field>
          <Field label="文字コード">
            <Select value={encoding} disabled={busy} onChange={(e) => setEncoding(e.target.value)}>
              <option value="utf-8">UTF-8</option>
              <option value="shift_jis">Shift_JIS（CP932）</option>
            </Select>
          </Field>
          <ErrorMessage message={error} />
          {message && <p role="status" className="text-sm text-green-700">{message}</p>}
          <Button type="submit" disabled={busy || !file}>{busy ? '取り込み中…' : '取り込む'}</Button>
        </form>
      </details>
    </Card>
  )
}
