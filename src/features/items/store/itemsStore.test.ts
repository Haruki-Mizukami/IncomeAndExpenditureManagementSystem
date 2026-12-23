import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useItemsStore } from './itemsStore'
import { itemsService } from '../services/itemsService'

vi.mock('../services/itemsService', () => ({
  itemsService: { list: vi.fn(), create: vi.fn(), remove: vi.fn() },
}))

const service = vi.mocked(itemsService)
const item = (id: string, name: string) => ({ id, name, useCount: 0, createdAt: '' })

describe('itemsStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useItemsStore.getState().reset()
  })

  it('adds an item and reloads the list', async () => {
    service.create.mockResolvedValue(item('1', 'A店'))
    service.list.mockResolvedValue([item('1', 'A店')])

    await useItemsStore.getState().addItem('A店')

    expect(service.create).toHaveBeenCalledWith('A店')
    expect(useItemsStore.getState().items.map((i) => i.name)).toEqual(['A店'])
  })

  it('shows a Japanese message for duplicates', async () => {
    const error = new AxiosError('Request failed', '409', undefined, undefined, {
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { error: { code: 'ITEM_EXISTS', message: 'Item already exists' } },
    })
    service.create.mockRejectedValue(error)

    await expect(useItemsStore.getState().addItem('A店')).rejects.toBe(error)
    expect(useItemsStore.getState().error).toBe('その項目はすでに登録されています')
  })

  it('removes an item locally', async () => {
    useItemsStore.setState({ items: [item('1', 'A店'), item('2', 'B店')] })
    service.remove.mockResolvedValue()

    await useItemsStore.getState().removeItem('1')

    expect(useItemsStore.getState().items.map((i) => i.name)).toEqual(['B店'])
  })
})
