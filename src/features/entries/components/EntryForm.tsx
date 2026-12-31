import { useId, useState, type FormEvent } from 'react'
import { Button, Field, Input } from '@/shared/components'
import type { Item } from '@/features/items/types'
import { balanceClass, formatSignedYen } from '../utils/calendar'
import type { Entry, EntryInput } from '../types'

const QUICK_PICK_COUNT = 8

type Props = {
  date: string
  /** 登録済み項目（よく使う順）。入力候補として表示する */
  items: Item[]
  /** 編集時は既存の記録を渡す */
  initial?: Entry
  onSubmit: (input: EntryInput, options: { saveItem: boolean }) => Promise<void>
  onCancel?: () => void
}

/**
 * 収支の登録・編集フォーム。
 * 項目名は自由入力で、登録済み項目はボタンと入力候補から選べる。
 * 未登録の項目名を入力したときは「よく使う項目に登録」を選べる。
 */
export const EntryForm = ({ date, items, initial, onSubmit, onCancel }: Props) => {
  const listId = useId()
  const [item, setItem] = useState(initial?.item ?? '')
  const [spent, setSpent] = useState(initial ? String(initial.spent) : '')
  const [recovered, setRecovered] = useState(initial ? String(initial.recovered) : '')
  const [memo, setMemo] = useState(initial?.memo ?? '')
  const [entryDate, setEntryDate] = useState(initial?.date ?? date)
  const [saveItem, setSaveItem] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const trimmedItem = item.trim()
  const isRegistered = items.some((i) => i.name === trimmedItem)
  const spentValue = Number(spent || 0)
  const recoveredValue = Number(recovered || 0)
  const balance = recoveredValue - spentValue

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (spentValue === 0 && recoveredValue === 0) {
      setFormError('使用金額か回収金額のどちらかを入力してください')
      return
    }
    setFormError(null)
    setIsSubmitting(true)
    try {
      await onSubmit(
        { item: !trimmedItem && initial?.item === null ? null : trimmedItem, spent: spentValue, recovered: recoveredValue, memo, date: entryDate },
        { saveItem: saveItem && !isRegistered && trimmedItem.length <= 30 },
      )
      if (!initial) {
        setItem('')
        setSpent('')
        setRecovered('')
        setMemo('')
        setSaveItem(false)
      }
    } catch {
      // エラーは store 側で表示する
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" aria-label={initial ? '記録を編集' : '記録を追加'}>
      <Field label="項目">
        <Input
          list={listId}
          required={initial?.item !== null}
          maxLength={initial?.source === 'csv' ? undefined : 30}
          value={item}
          placeholder="自由に入力、または下から選択"
          onChange={(e) => setItem(e.target.value)}
        />
        <datalist id={listId}>
          {items.map((i) => (
            <option key={i.id} value={i.name} />
          ))}
        </datalist>
      </Field>

      {items.length > 0 && (
        <div className="flex flex-wrap gap-1" aria-label="よく使う項目">
          {items.slice(0, QUICK_PICK_COUNT).map((i) => (
            <button
              key={i.id}
              type="button"
              onClick={() => setItem(i.name)}
              aria-pressed={i.name === trimmedItem}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${
                i.name === trimmedItem
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {i.name}
            </button>
          ))}
        </div>
      )}

      {trimmedItem && trimmedItem.length <= 30 && !isRegistered && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={saveItem} onChange={(e) => setSaveItem(e.target.checked)} />
          「{trimmedItem}」をよく使う項目に登録する
        </label>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Field label="使用金額（円）">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={spent}
            onChange={(e) => setSpent(e.target.value)}
          />
        </Field>
        <Field label="回収金額（円）">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={recovered}
            onChange={(e) => setRecovered(e.target.value)}
          />
        </Field>
      </div>
      <p className="text-right text-sm">
        収支 <span className={`font-semibold ${balanceClass(balance)}`}>{formatSignedYen(balance)}</span>
      </p>

      <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 [&>label]:min-w-0">
        <Field label="日付">
          <Input type="date" className="entry-date-input block min-w-0 max-w-full appearance-none box-border" required value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
        </Field>
        <Field label="メモ">
          <Input value={memo} maxLength={200} onChange={(e) => setMemo(e.target.value)} />
        </Field>
      </div>

      {formError && (
        <p role="alert" className="text-sm text-red-600">
          {formError}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting} className="flex-1">
          {initial ? '更新' : '追加'}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            キャンセル
          </Button>
        )}
      </div>
    </form>
  )
}
