export type User = {
  id: string
  name: string
  loginId: string
  isAdmin: boolean
  discordLinked: boolean
  createdAt: string
}

export type LoginRequest = {
  loginId: string
  password: string
}

export type Invite = {
  loginId: string
  expiresAt: string
}

export type RegisterRequest = {
  /** 招待 URL のトークン */
  token: string
  name: string
  password: string
}

export type AuthResponse = {
  token: string
  user: User
}
