import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Card, ErrorMessage, Field, Input } from '@/shared/components'
import { useAuthStore } from '../store/authStore'

type Mode = 'login' | 'register'

/** ログイン / 新規登録の共通フォーム */
export const AuthForm = ({ mode }: { mode: Mode }) => {
  const navigate = useNavigate()
  const { login, register, isLoading, error } = useAuthStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const isRegister = mode === 'register'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    try {
      if (isRegister) await register({ name, email, password })
      else await login({ email, password })
      navigate('/calendar', { replace: true })
    } catch {
      // エラーは store の error に入る
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <h1 className="mb-1 text-xl font-bold">収支管理</h1>
        <p className="mb-6 text-sm text-slate-500">{isRegister ? 'アカウント作成' : 'ログイン'}</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <Field label="名前">
              <Input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
            </Field>
          )}
          <Field label="メールアドレス">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </Field>
          <Field label="パスワード">
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={isRegister ? 8 : undefined}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
          </Field>
          {isRegister && (
            <p className="text-xs text-slate-500">
              記録した収支は「みんなの収支」と Discord の /total で、ほかのユーザー全員にも表示されます。
            </p>
          )}
          <ErrorMessage message={error} />
          <Button type="submit" disabled={isLoading} className="w-full">
            {isRegister ? '登録する' : 'ログイン'}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          {isRegister ? (
            <>
              アカウントをお持ちの方は <Link to="/login" className="text-blue-600 hover:underline">ログイン</Link>
            </>
          ) : (
            <>
              はじめての方は <Link to="/register" className="text-blue-600 hover:underline">アカウント作成</Link>
            </>
          )}
        </p>
      </Card>
    </div>
  )
}

export const LoginPage = () => <AuthForm mode="login" />
export const RegisterPage = () => <AuthForm mode="register" />
