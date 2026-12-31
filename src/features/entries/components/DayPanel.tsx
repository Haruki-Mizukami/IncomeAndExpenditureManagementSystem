import { useState } from 'react'
import { Button, Card } from '@/shared/components'
import { useItemsStore } from '@/features/items/store/itemsStore'
import { useEntriesStore } from '../store/entriesStore'
import { balanceClass, formatSignedYen, formatYen } from '../utils/calendar'
import type { Entry, EntryInput } from '../types'
import { EntryForm } from './EntryForm'

const formatDateLabel = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const weekday = '日月火水木金土'[new Date(y, m - 1, d).getDay()]
  return `${m}月${d}日（${weekday}）`
}

/** 選択した日の記録一覧と追加・編集フォーム */
export const DayPanel = ({ date }: { date: string }) => {
  const { entries, createEntry, updateEntry, deleteEntry } = useEntriesStore()
  const { items, addItem, fetchItems } = useItemsStore()
  const [editing, setEditing] = useState<Entry | null>(null)
  const dayEntries = entries.filter((e) => e.date === date)
  const dayBalance = dayEntries.reduce((sum, e) => sum + e.balance, 0)

  const handleDelete = async (entry: Entry) => {
    if (!window.confirm(`${entry.item ?? '項目なし'}（${formatSignedYen(entry.balance)}）を削除しますか？`)) return
    await deleteEntry(entry.id).catch(() => undefined)
  }

  /** 保存後、必要なら項目を登録し、よく使う順を更新する */
  const afterSave = async (input: EntryInput, saveItem: boolean) => {
    if (saveItem && input.item) await addItem(input.item).catch(() => undefined)
    else await fetchItems()
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">{formatDateLabel(date)}</h2>
        {dayEntries.length > 0 && (
          <span className={`font-semibold ${balanceClass(dayBalance)}`}>{formatSignedYen(dayBalance)}</span>
        )}
      </div>

      {dayEntries.length === 0 ? (
        <p className="text-sm text-slate-400">この日の記録はありません</p>
      ) : (
        <ul className="divide-y divide-slate-100" aria-label="この日の記録">
          {dayEntries.map((entry) => (
            <li key={entry.id} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">
                  {entry.item}
                  {entry.source === 'discord' && (
                    <span className="ml-1 rounded bg-indigo-100 px-1 text-[10px] font-normal text-indigo-700">Discord</span>
                  )}
                </p>
                <p className="text-xs text-slate-500">
                  使用 {formatYen(entry.spent)} / 回収 {formatYen(entry.recovered)}
                  {entry.memo && ` ・ ${entry.memo}`}
                </p>
              </div>
              <span className={`shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums ${balanceClass(entry.balance)}`}>
                {formatSignedYen(entry.balance)}
              </span>
              <Button variant="ghost" className="shrink-0 px-2 py-2 text-xs" onClick={() => setEditing(entry)}>
                編集
              </Button>
              <Button variant="dangerGhost" className="shrink-0 px-2 py-2 text-xs" onClick={() => handleDelete(entry)}>
                削除
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-slate-100 pt-4">
        <h3 className="mb-2 text-sm font-semibold text-slate-700">{editing ? '編集' : '追加'}</h3>
        {editing ? (
          <EntryForm
            key={editing.id}
            date={date}
            items={items}
            initial={editing}
            onSubmit={async (input, { saveItem }) => {
              await updateEntry(editing.id, input)
              setEditing(null)
              await afterSave(input, saveItem)
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <EntryForm
            key={date}
            date={date}
            items={items}
            onSubmit={async (input, { saveItem }) => {
              await createEntry(input)
              await afterSave(input, saveItem)
            }}
          />
        )}
      </div>
    </Card>
  )
}
