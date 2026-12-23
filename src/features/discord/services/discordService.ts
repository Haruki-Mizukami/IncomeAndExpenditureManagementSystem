import { apiClient } from '@/shared/services/apiClient'

export type LinkCode = { code: string; expiresAt: string }

export const discordService = {
  issueLinkCode: async () => (await apiClient.post<LinkCode>('/discord/link-code')).data,
  unlink: async () => {
    await apiClient.delete('/discord/link')
  },
}
