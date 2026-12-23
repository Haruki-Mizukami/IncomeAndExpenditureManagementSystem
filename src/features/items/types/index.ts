/** よく使う項目（入力候補） */
export type Item = {
  id: string
  name: string
  /** この項目名での記録件数（よく使う順の並び替えに使う） */
  useCount: number
  createdAt: string
}
