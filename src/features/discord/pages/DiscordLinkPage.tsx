import { useEffect, useState } from 'react'
import { Button, Card, ErrorMessage } from '@/shared/components'
import { getErrorMessage } from '@/shared/services/apiClient'
import { useAuthStore } from '@/features/auth/store/authStore'
import { discordService, type LinkCode } from '../services/discordService'

const COMMANDS: [string, string][] = [
  ['/record item:A店 spent:10000 recovered:25000', '記録（項目は候補から選ぶか自由入力、date 省略で今日）'],
  ['/item add name:A店', 'よく使う項目を登録（/item list, /item remove もあり）'],
  ['/calendar', '今月のカレンダーを表示'],
  ['/summary month:2026-12', '月の収支と項目別の内訳'],
  ['/day date:2026-12-24', '指定日の明細'],
  ['/undo', '最後に記録したものを取り消し'],
  ['/total', '公開中の全員の収支を合算（user1〜user5 でメンバー指定も可）'],
]

/** Discord 連携: ワンタイムコードを発行し、Discord で /link を実行してもらう */
export const DiscordLinkPage = () => {
  const { user, refreshUser } = useAuthStore()
  const [linkCode, setLinkCode] = useState<LinkCode | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  // 連携は Discord 側で完了するので、画面に戻ってきたら状態を取り直す
  useEffect(() => {
    refreshUser().catch(() => undefined)
    const onFocus = () => {
      refreshUser().catch(() => undefined)
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refreshUser])

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(getErrorMessage(e, '処理に失敗しました'))
    } finally {
      setIsBusy(false)
    }
  }

  const issue = () => run(async () => setLinkCode(await discordService.issueLinkCode()))

  const unlink = () =>
    run(async () => {
      if (!window.confirm('Discord との連携を解除しますか？')) return
      await discordService.unlink()
      setLinkCode(null)
      await refreshUser()
    })

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold">Discord 連携</h1>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm">連携状態</span>
          {user?.discordLinked ? (
            <span className="rounded-full bg-green-100 px-3 py-1 text-sm text-green-700">連携済み</span>
          ) : (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">未連携</span>
          )}
        </div>
        <ErrorMessage message={error} />

        {user?.discordLinked ? (
          <Button variant="danger" onClick={unlink} disabled={isBusy}>
            連携を解除
          </Button>
        ) : (
          <>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
              <li>下のボタンで連携コードを発行（有効期限 10 分）</li>
              <li>
                Discord で <code className="rounded bg-slate-100 px-1">/link code:コード</code> を実行
              </li>
              <li>この画面に戻ると「連携済み」になります</li>
            </ol>
            <Button onClick={issue} disabled={isBusy}>
              連携コードを発行
            </Button>
            {linkCode && (
              <div className="rounded-md border border-dashed border-blue-300 bg-blue-50 p-4 text-center">
                <p className="font-mono text-3xl font-bold tracking-widest" aria-label="連携コード">
                  {linkCode.code}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  有効期限: {new Date(linkCode.expiresAt).toLocaleTimeString('ja-JP')}
                </p>
                <Button
                  variant="secondary"
                  className="mt-3"
                  onClick={() => navigator.clipboard?.writeText(`/link code:${linkCode.code}`)}
                >
                  コマンドをコピー
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">Discord で使えるコマンド</h2>
        <p className="mb-3 text-sm text-slate-500">
          記録・カレンダー・サマリーの返信はチャンネルの全員に表示されます（連携や項目登録の返信、エラーは本人にだけ表示）。
        </p>
        <dl className="space-y-2 text-sm">
          {COMMANDS.map(([cmd, desc]) => (
            <div key={cmd}>
              <dt>
                <code className="break-all rounded bg-slate-100 px-1">{cmd}</code>
              </dt>
              <dd className="ml-1 text-slate-500">{desc}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  )
}
