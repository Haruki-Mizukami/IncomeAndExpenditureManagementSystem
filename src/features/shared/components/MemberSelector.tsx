import type { ShareableUser } from '../types'

type Props = {
  users: ShareableUser[]
  /** 空配列なら「全員」 */
  selectedIds: string[]
  onToggle: (id: string) => void
  onSelectAll: () => void
}

const chipClass = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm ${
    active ? 'border-blue-500 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
  }`

/** 合算するメンバーの選択。「全員」か、個別に複数選ぶ */
export const MemberSelector = ({ users, selectedIds, onToggle, onSelectAll }: Props) => {
  const isAll = selectedIds.length === 0
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="合算するメンバー">
      <button type="button" aria-pressed={isAll} className={chipClass(isAll)} onClick={onSelectAll}>
        全員
      </button>
      {users.map((u) => {
        const active = selectedIds.includes(u.id)
        return (
          <button key={u.id} type="button" aria-pressed={active} className={chipClass(active)} onClick={() => onToggle(u.id)}>
            {u.name}
            {u.isSelf && <span className="ml-1 text-xs opacity-75">（自分）</span>}
          </button>
        )
      })}
    </div>
  )
}
