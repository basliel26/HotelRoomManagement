import { describe, expect, it, vi } from 'vitest'
import { fetchAllPages } from './syncPagination'

describe('fetchAllPages', () => {
  it('fetches every row across full and partial pages', async () => {
    const rows = Array.from({ length: 2505 }, (_, index) => index)
    const fetchPage = vi.fn(async (from: number, to: number) => rows.slice(from, to + 1))

    const result = await fetchAllPages(fetchPage, 1000)

    expect(result).toEqual(rows)
    expect(fetchPage.mock.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
  })

  it('rejects invalid page sizes', async () => {
    await expect(fetchAllPages(async () => [], 0)).rejects.toThrow('Page size must be a positive integer')
  })
})
