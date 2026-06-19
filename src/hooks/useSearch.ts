import { useState, useEffect, useRef, useCallback } from 'react'
import type { Item } from '../types'
import { searchItems } from '../services/mockApi'
import { useDebounce } from './useDebounce'

export interface UseSearchReturn {
  query: string
  setQuery: (q: string) => void
  results: Item[]
  isLoading: boolean
  error: string | null
}

/** Read the initial query from the URL search params (?q=...) */
function getInitialQuery(): string {
  const params = new URLSearchParams(window.location.search)
  return params.get('q') ?? ''
}

export function useSearch(): UseSearchReturn {
  const [query, setQueryState] = useState(getInitialQuery)
  const [results, setResults] = useState<Item[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reusable useDebounce hook handles the 300 ms debounce.
  const debouncedQuery = useDebounce(query, 300)

  // Incrementing request ID to prevent stale responses from overwriting newer ones.
  const requestIdRef = useRef(0)

  // Persist query in URL, wrap setQuery so it also updates the URL.
  const setQuery = useCallback((q: string) => {
    setQueryState(q)

    const url = new URL(window.location.href)
    if (q) {
      url.searchParams.set('q', q)
    } else {
      url.searchParams.delete('q')
    }
    window.history.replaceState({}, '', url.toString())
  }, [])

  // Also sync when the user navigates with the back/forward buttons.
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search)
      setQueryState(params.get('q') ?? '')
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // Async search — fires whenever the debounced query changes.
  useEffect(() => {
    const currentRequestId = ++requestIdRef.current

    setIsLoading(true)
    setError(null)

    searchItems(debouncedQuery)
      .then(data => {
        // Stale-response prevention — discard if a newer request has been issued.
        if (currentRequestId === requestIdRef.current) {
          setResults(data)
          setIsLoading(false)
        }
      })
      .catch(err => {
        if (currentRequestId === requestIdRef.current) {
          setError(err instanceof Error ? err.message : 'Something went wrong')
          setIsLoading(false)
        }
      })
  }, [debouncedQuery])

  return { query, setQuery, results, isLoading, error }
}
