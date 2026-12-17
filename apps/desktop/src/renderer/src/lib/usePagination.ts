import { useEffect, useMemo, useState } from 'react'

export const DEFAULT_PAGE_SIZE = 20
export const PAGE_SIZE_OPTIONS = [10, DEFAULT_PAGE_SIZE, 50]

export type PaginationResult<T> = {
  page: number
  pageSize: number
  pageItems: T[]
  total: number
  setPage: (page: number) => void
  setPageSize: (size: number) => void
}

export function usePagination<T>(items: readonly T[], resetKey: string): PaginationResult<T> {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))

  useEffect(() => {
    setPage(1)
  }, [resetKey])

  useEffect(() => {
    setPage(current => Math.min(current, pageCount))
  }, [pageCount])

  const pageItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize]
  )

  function changePageSize(size: number) {
    if (PAGE_SIZE_OPTIONS.includes(size)) {
      setPageSize(size)
      setPage(1)
    }
  }

  return { page, pageSize, pageItems, total: items.length, setPage, setPageSize: changePageSize }
}
