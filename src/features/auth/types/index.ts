export type User = {
  id: string
  name: string
  email: string
  discordLinked: boolean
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
