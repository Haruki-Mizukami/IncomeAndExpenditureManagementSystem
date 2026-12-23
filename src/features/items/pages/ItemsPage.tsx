import { useEffect, useState, type FormEvent } from 'react'
import { Button, Card, ErrorMessage, Input } from '@/shared/components'
import { useItemsStore } from '../store/itemsStore'

/** よく使う項目の登録・削除 */
export const ItemsPage = () => {
  const { items, error, fetchItems, addItem, removeItem } = useItemsStore()
  const [name, setName] = useState('')

  useEffect(() => {
    fetchItems()
  }, [fetchItems])

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await addItem(name.trim())
      setName('')
    } catch {
      // エラーは store の error に入る
    }
  }

  const handleRemove = async (id: string, itemName: string) => {
    if (!window.confirm(`「${itemName}」の登録を削除しますか？（過去の記録は残ります）`)) return
    await removeItem(id).catch(() => undefined)
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-bold">よく使う項目</h1>
        <p className="text-sm text-slate-500">
          登録した項目は、Web の入力フォームと Discord の <code className="rounded bg-slate-100 px-1">/record</code>{' '}
          で候補に表示されます。登録していない項目名も自由に入力できます。
        </p>
      </div>

      <Card className="space-y-3">
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            aria-label="項目名"
            placeholder="項目名（30 文字まで）"
            maxLength={30}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" className="shrink-0">
            登録
          </Button>
        </form>
        <ErrorMessage message={error} />

        {items.length === 0 ? (
          <p className="text-sm text-slate-400">まだ登録された項目はありません</p>
        ) : (
          <ul className="divide-y divide-slate-100" aria-label="登録済みの項目">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between py-2">
                <span>
                  {item.name}
                  <span className="ml-2 text-xs text-slate-400">{item.useCount} 回</span>
                </span>
                <Button variant="ghost" className="px-2 py-1 text-xs text-red-600" onClick={() => handleRemove(item.id, item.name)}>
                  削除
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
