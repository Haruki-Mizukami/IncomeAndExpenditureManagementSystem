import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import type { User } from '@/features/auth/types'
import { useAuthStore } from '@/features/auth/store/authStore'
import { Button, Card, ErrorMessage, Field, Input } from '@/shared/components'
import { getErrorCode, getErrorMessage } from '@/shared/services/apiClient'
import { adminService } from '../services/adminService'

const errorMessage = (error: unknown) => {
  const code = getErrorCode(error)
  if (code === 'LAST_ADMIN') return '最後の管理者の権限は解除できません'
  if (code === 'LOGIN_ID_EXISTS') return 'このログイン ID はすでに登録されています'
  if (code === 'FORBIDDEN') return '管理者権限がありません'
  return getErrorMessage(error, '管理操作に失敗しました')
}

export const AdminPage = () => {
  const { user, refreshUser } = useAuthStore()
  const [users, setUsers] = useState<User[]>([])
  const [editing, setEditing] = useState<User | null>(null)
  const [name, setName] = useState('')
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [inviteId, setInviteId] = useState('')
  const [invite, setInvite] = useState<{ url: string; expiresAt: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user?.isAdmin) return
    let active = true
    adminService.listUsers()
      .then((result) => { if (active) setUsers(result) })
      .catch((e: unknown) => { if (active) setError(errorMessage(e)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user?.isAdmin])

  const selectUser = (selected: User | null) => {
    setEditing(selected)
    setName(selected?.name ?? '')
    setLoginId(selected?.loginId ?? '')
    setIsAdmin(selected?.isAdmin ?? false)
    setPassword('')
    setMessage(null)
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const input = { name, loginId, isAdmin, ...(password ? { password } : {}) }
      const saved = editing
        ? await adminService.updateUser(editing.id, input)
        : await adminService.createUser(input)
      setPassword('')
      setUsers((current) => editing
        ? current.map((item) => item.id === saved.id ? saved : item)
        : [...current, saved])
      setEditing(saved)
      setMessage('ユーザーを保存しました')
      if (saved.id === user?.id) await refreshUser()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const issueInvite = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setInvite(null)
    try {
      setInvite(await adminService.invite(inviteId))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (!user?.isAdmin) return <Navigate to="/calendar" replace />

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">管理</h1>
      <ErrorMessage message={error} />
      {message && <p role="status" className="text-sm text-green-700">{message}</p>}
      <Card>
        <h2 className="mb-3 font-semibold">招待で登録</h2>
        <form onSubmit={issueInvite} className="space-y-3">
          <Field label="招待するログイン ID">
            <Input value={inviteId} onChange={(e) => setInviteId(e.target.value)} required pattern="[a-z0-9_-]{3,32}" />
          </Field>
          <p className="text-sm text-slate-500">ID は半角小文字・数字・_・- の3〜32文字です。同じ ID の招待を再発行すると以前の招待は無効になります。</p>
          <Button type="submit" disabled={busy}>招待 URL を発行</Button>
        </form>
        {invite && (
          <div className="mt-3 space-y-2">
            <Field label="招待 URL（本人だけに共有してください）"><Input value={invite.url} readOnly /></Field>
            <p className="text-sm text-slate-500">有効期限：{new Date(invite.expiresAt).toLocaleString()}（1回限り）</p>
          </div>
        )}
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">ユーザー一覧</h2>
        {loading ? <p>読み込み中…</p> : (
          <ul className="space-y-2">
            {users.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-all">{item.name}（{item.loginId}）{item.isAdmin && '・管理者'}</span>
                <Button variant="secondary" disabled={busy} onClick={() => selectUser(item)}>編集</Button>
              </li>
            ))}
          </ul>
        )}
        <Button className="mt-3" variant="secondary" disabled={busy} onClick={() => selectUser(null)}>直接登録に切り替え</Button>
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">{editing ? 'ユーザー編集' : '管理者による直接登録'}</h2>
        <form onSubmit={save} className="space-y-3">
          <Field label="表示名"><Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} /></Field>
          <Field label="ログイン ID"><Input value={loginId} onChange={(e) => setLoginId(e.target.value)} required /></Field>
          <p className="text-sm text-slate-500">新しい ID は半角小文字・数字・_・- の3〜32文字です。</p>
          <Field label={editing ? '新しいパスワード（変更しない場合は空欄）' : '初期パスワード（8文字以上）'}>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required={!editing} minLength={8} autoComplete="new-password" />
          </Field>
          <p className="text-sm text-slate-500">パスワード変更後は既存のログインが無効になります。自分のパスワードを変更すると再ログインが必要です。</p>
          <label className="flex items-center gap-2"><input type="checkbox" checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} />管理者権限</label>
          <Button type="submit" disabled={busy}>{busy ? '処理中…' : '保存'}</Button>
        </form>
      </Card>
    </div>
  )
}
