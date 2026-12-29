import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button, Card, ErrorMessage, Field, Input } from '@/shared/components'
import { getErrorCode } from '@/shared/services/apiClient'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/authStore'

const AuthLayout = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="flex min-h-screen items-center justify-center px-4">
    <Card className="w-full max-w-sm">
      <h1 className="mb-1 text-xl font-bold">収支管理</h1>
      <p className="mb-6 text-sm text-slate-500">{title}</p>
      {children}
    </Card>
  </div>
)

export const LoginPage = () => {
  const navigate = useNavigate()
  const { login, isLoading, error } = useAuthStore()
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await login({ loginId, password })
      navigate('/calendar', { replace: true })
    } catch {
      // エラーは store の error に入る
    }
  }

  return (
    <AuthLayout title="ログイン">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="ID">
          <Input
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
        </Field>
        <Field label="パスワード">
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </Field>
        <ErrorMessage message={error} />
        <Button type="submit" disabled={isLoading} className="w-full">
          ログイン
        </Button>
      </form>
      <p className="mt-4 text-xs text-slate-500">
        メールアドレスで登録した方は、そのメールアドレスが ID です。アカウントの作成には、管理者が発行する招待 URL が必要です。
      </p>
    </AuthLayout>
  )
}

/** 招待 URL（/register#トークン）から開く登録画面。ID は招待で決まっている */
export const RegisterPage = () => {
  const navigate = useNavigate()
  const token = useLocation().hash.slice(1)
  const { register, isLoading, error } = useAuthStore()
  const [loginId, setLoginId] = useState<string | null>(null)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    let active = true
    setLoginId(null)
    setInviteError(null)
    authService
      .invite(token)
      .then((invite) => {
        if (active) setLoginId(invite.loginId)
      })
      .catch((e: unknown) => {
        if (!active) return
        setInviteError(
          getErrorCode(e) === 'INVALID_INVITE'
            ? '招待 URL が正しくないか、使用済みまたは期限切れです。管理者に再発行を依頼してください'
            : '招待を確認できませんでした。時間をおいて、ページを再読み込みしてください',
        )
      })
    return () => {
      active = false
    }
  }, [token])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await register({ token, name, password })
      navigate('/calendar', { replace: true })
    } catch {
      // エラーは store の error に入る
    }
  }

  return (
    <AuthLayout title="アカウント作成">
      <ErrorMessage message={inviteError} />
      {!loginId && !inviteError && <p className="text-sm text-slate-500">招待を確認しています…</p>}
      {loginId && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="ID（ログインに使います）">
            <Input value={loginId} readOnly autoComplete="username" />
          </Field>
          <Field label="名前">
            <Input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </Field>
          <Field label="パスワード（8 文字以上）">
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </Field>
          <p className="text-xs text-slate-500">
            記録した収支は「みんなの収支」と Discord の /total で、ほかのユーザー全員にも表示されます。
          </p>
          <ErrorMessage message={error} />
          <Button type="submit" disabled={isLoading} className="w-full">
            登録する
          </Button>
        </form>
      )}
      <p className="mt-4 text-center text-sm text-slate-500">
        アカウントをお持ちの方は <Link to="/login" className="text-blue-600 hover:underline">ログイン</Link>
      </p>
    </AuthLayout>
  )
}
