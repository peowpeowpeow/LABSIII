import { useState, useEffect } from 'react'

async function get(path, signal) {
  const res = await fetch('/api/' + path, { signal })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}

// Справочники и история могут занимать больше одной страницы API.
async function all(path, signal) {
  const rows = []
  for (let page = 1; ; page++) {
    const { items, total } = await get(path + '?limit=100&page=' + page, signal)
    rows.push(...items)
    if (!items.length || rows.length >= total) return rows
  }
}

async function load(id, signal) {
  if (id === undefined) return all('donors', signal)
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(+id)) return null
  let donor
  try {
    donor = await get('donors/' + id, signal)
  } catch (error) {
    if (error.message === 'HTTP 404') return null
    throw error
  }
  const [visits, centers] = await Promise.all([
    all('donors/' + id + '/appointments', signal), all('centers', signal)
  ])
  return { donor, visits, centers }
}

export function useData(id) {
  const [result, setResult] = useState()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    load(id, signal).then(data => {
      if (!signal.aborted) setResult({ id, data })
    }).catch(() => {
      if (!signal.aborted) setResult({ id, failed: true })
    })
    return () => controller.abort()
  }, [id, attempt])
  return {
    ...(result?.id === id ? result : {}),
    retry: () => { setResult(undefined); retry(n => n + 1) }
  }
}
