import { useState } from 'react'
import { Button, Card } from '@/shared/components'
import { useTransactionsStore } from '../store/transactionsStore'
import { formatYen } from '../utils/calendar'
import type { Transaction } from '../types'
import { TransactionForm } from './TransactionForm'

const formatDateLabel = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const weekday = '日月火水木金土'[new Date(y, m - 1, d).getDay()]
  return `${m}月${d}日（${weekday}）`
}

/** 選択した日の収支一覧と追加・編集フォーム */
export const DayPanel = ({ date }: { date: string }) => {
  const { transactions, createTransaction, updateTransaction, deleteTransaction } = useTransactionsStore()
  const [editing, setEditing] = useState<Transaction | null>(null)
  const items = transactions.filter((t) => t.date === date)

  const handleDelete = async (tx: Transaction) => {
    if (!window.confirm(`${tx.category} ${formatYen(tx.amount)} を削除しますか？`)) return
    await deleteTransaction(tx.id).catch(() => undefined)
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">{formatDateLabel(date)}</h2>

      {items.length === 0 ? (
        <p className="text-sm text-slate-400">この日の記録はありません</p>
      ) : (
        <ul className="divide-y divide-slate-100" aria-label="この日の収支">
          {items.map((tx) => (
            <li key={tx.id} className="flex items-center gap-2 py-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${tx.type === 'income' ? 'bg-green-500' : 'bg-red-500'}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  {tx.category}
                  {tx.source === 'discord' && (
                    <span className="ml-1 rounded bg-indigo-100 px-1 text-[10px] text-indigo-700">Discord</span>
                  )}
                </p>
                {tx.memo && <p className="truncate text-xs text-slate-500">{tx.memo}</p>}
              </div>
              <span className={`text-sm tabular-nums ${tx.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                {tx.type === 'income' ? '+' : '-'}
                {formatYen(tx.amount)}
              </span>
              <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing(tx)}>
                編集
              </Button>
              <Button variant="ghost" className="px-2 py-1 text-xs text-red-600" onClick={() => handleDelete(tx)}>
                削除
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-slate-100 pt-4">
        <h3 className="mb-2 text-sm font-semibold text-slate-700">{editing ? '編集' : '追加'}</h3>
        {editing ? (
          <TransactionForm
            key={editing.id}
            date={date}
            initial={editing}
            onSubmit={async (input) => {
              await updateTransaction(editing.id, input)
              setEditing(null)
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <TransactionForm key={date} date={date} onSubmit={createTransaction} />
        )}
      </div>
    </Card>
  )
}
