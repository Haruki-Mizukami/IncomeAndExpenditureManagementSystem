import { useState, type FormEvent } from 'react'
import { Button, Field, Input, Select } from '@/shared/components'
import { CATEGORIES } from '@/shared/constants'
import type { Transaction, TransactionInput, TransactionType } from '../types'

type Props = {
  date: string
  /** 編集時は既存の取引を渡す */
  initial?: Transaction
  onSubmit: (input: TransactionInput) => Promise<void>
  onCancel?: () => void
}

/** 収支の登録・編集フォーム */
export const TransactionForm = ({ date, initial, onSubmit, onCancel }: Props) => {
  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense')
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [category, setCategory] = useState<string>(initial?.category ?? CATEGORIES.expense[0])
  const [memo, setMemo] = useState(initial?.memo ?? '')
  const [txDate, setTxDate] = useState(initial?.date ?? date)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const changeType = (next: TransactionType) => {
    setType(next)
    setCategory(CATEGORIES[next][0])
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    try {
      await onSubmit({ type, amount: Number(amount), category, memo, date: txDate })
      if (!initial) {
        setAmount('')
        setMemo('')
      }
    } catch {
      // エラーは store 側で表示する
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" aria-label={initial ? '収支を編集' : '収支を追加'}>
      <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1" role="radiogroup" aria-label="種別">
        {(['expense', 'income'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => changeType(t)}
            className={`rounded py-1.5 text-sm font-medium ${
              type === t ? (t === 'expense' ? 'bg-red-500 text-white' : 'bg-green-600 text-white') : 'text-slate-600'
            }`}
          >
            {t === 'expense' ? '支出' : '収入'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="金額（円）">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="カテゴリ">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES[type].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="日付">
        <Input type="date" required value={txDate} onChange={(e) => setTxDate(e.target.value)} />
      </Field>
      <Field label="メモ">
        <Input value={memo} maxLength={200} onChange={(e) => setMemo(e.target.value)} />
      </Field>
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
