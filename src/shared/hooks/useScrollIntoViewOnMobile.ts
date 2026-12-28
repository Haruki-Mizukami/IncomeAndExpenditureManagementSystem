import { useCallback, useRef } from 'react'

/** これより狭い画面では、カレンダーと日別パネルが縦に並ぶ（Tailwind の lg と同じ） */
const STACKED_LAYOUT_QUERY = '(max-width: 1023px)'

/**
 * スマホなど縦並びのレイアウトで、要素の位置までスクロールする関数を返す。
 * PC（横並び）では何もしない。
 */
export const useScrollIntoViewOnMobile = <T extends HTMLElement>() => {
  const ref = useRef<T>(null)
  const scrollIntoView = useCallback(() => {
    if (!window.matchMedia?.(STACKED_LAYOUT_QUERY).matches) return
    // 選択した日の内容が描画されてからスクロールする
    requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [])
  return [ref, scrollIntoView] as const
}
