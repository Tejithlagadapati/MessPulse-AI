import { useCallback, useEffect, useState } from 'react'

export function useAsyncResource(loader) {
  const [state, setState] = useState({ data: null, loading: true, error: null, loader: null })
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    loader().then((data) => {
      if (active) setState({ data, loading: false, error: null, loader })
    }).catch((error) => {
      if (active) setState({ data: null, loading: false, error, loader })
    })
    return () => { active = false }
  }, [loader, revision])

  const retry = useCallback(() => {
    setState((current) => ({ ...current, loading: true, error: null }))
    setRevision((current) => current + 1)
  }, [])

  const currentLoader = state.loader === loader
  return { data: currentLoader ? state.data : null, loading: !currentLoader || state.loading, error: currentLoader ? state.error : null, retry }
}
