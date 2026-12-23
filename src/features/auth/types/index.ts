export type User = {
  id: string
  name: string
  email: string
  discordLinked: boolean
  /** 「みんなの収支」で他のユーザーに公開するか */
  shareEnabled: boolean
  createdAt: string
}

export type LoginRequest = {
  email: string
  password: string
}

export type RegisterRequest = LoginRequest & {
  name: string
}

export type AuthResponse = {
  token: string
  user: User
}
