import { useCallback, useEffect, useState } from 'react'
import { apiErrorMessage } from '@/api/errors.ts'

export type ResourceState<T> = { data: T; loading: boolean; error: string }

/** Shared loading/empty/error state for API-backed pages. No fallback data is injected. */
export function useApiResource<T>(loader: () => Promise<T>, initial: T) {
  const [state, setState] = useState<ResourceState<T>>({ data: initial, loading: true, error: '' })
  const reload = useCallback(async () => {
    setState(current => ({ ...current, loading: true, error: '' }))
    try { setState({ data: await loader(), loading: false, error: '' }) }
    catch (error) { setState(current => ({ ...current, loading: false, error: apiErrorMessage(error) })) }
  }, [loader])
  useEffect(() => { void reload() }, [reload])
  return { ...state, reload }
}
