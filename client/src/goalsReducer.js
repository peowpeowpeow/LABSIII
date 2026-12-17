export const types = ['whole', 'plasma', 'platelets']

// Одна цель на каждый вид донации. Количество — личная цель донора.
export function goalsReducer(state, { type, kind, value }) {
  if (type === 'RESET') return state.length ? [] : state
  if (!types.includes(kind)) return state
  const row = state.find(item => item.kind === kind)
  if (type === 'ADD') {
    if (row) return state
    return [...state, { kind, target: 1, done: 0 }]
  }
  if (!row) return state
  if (type === 'REMOVE') return state.filter(item => item !== row)
  if (!Number.isInteger(value)) return state

  let updated
  if (type === 'TARGET' && value >= Math.max(1, row.done) &&
      value <= 99 && value !== row.target) {
    updated = { ...row, target: value }
  }
  if (type === 'DONE' && value >= 0 &&
      value <= row.target && value !== row.done) {
    updated = { ...row, done: value }
  }
  return updated ? state.map(x => x === row ? updated : x) : state
}

export function restore(raw) {
  try {
    const rows = JSON.parse(raw)
    if (!Array.isArray(rows)) return []
    const seen = new Set()
    return rows.filter(x => {
      if (!x || !types.includes(x.kind) || seen.has(x.kind) ||
          !Number.isInteger(x.target) || x.target < 1 || x.target > 99 ||
          !Number.isInteger(x.done) || x.done < 0 || x.done > x.target)
        return false
      seen.add(x.kind)
      return true
    })
  } catch {
    return []
  }
}
