const test = require('node:test')
const assert = require('node:assert/strict')

const run = async fn => fn(await import('../client/src/goalsReducer.js'))
test('Цели: повторное добавление не сбрасывает прогресс', () => run(({ goalsReducer: reduce }) => {
  const action = { type: 'ADD', kind: 'whole' }
  const state = reduce(reduce([], action), { ...action, type: 'DONE', value: 1 })
  assert.equal(state[0].done, 1)
  assert.equal(reduce(state, action), state)
}))

test('Цели: изменение количества без мутации, границы и отмена отметки', () => run(({ goalsReducer: reduce }) => {
  const initial = Object.freeze([Object.freeze({ kind: 'plasma', target: 2, done: 2 })])
  const send = (state, type, value) => reduce(state, { kind: 'plasma', type, value })
  for (const n of [-1, 0, 1, 2.5, 100]) assert.equal(send(initial, 'TARGET', n), initial)
  assert.equal(send(initial, 'DONE', 3), initial)
  const changed = send(send(initial, 'DONE', 1), 'TARGET', 1)
  assert.deepEqual(changed, [{ kind: 'plasma', target: 1, done: 1 }])
}))

test('Цели: удаление одной позиции и полный сброс', () => run(({ goalsReducer: reduce }) => {
  const state = ['plasma', 'whole'].reduce((s, kind) => reduce(s, { type: 'ADD', kind }), [])
  const next = reduce(state, { type: 'REMOVE', kind: 'plasma' })
  assert.deepEqual(next, [state[1]])
  assert.deepEqual(reduce(next, { type: 'RESET' }), [])
}))

test('Цели: восстановление, повторы и повреждённый JSON', () => run(({ restore }) => {
  const row = { kind: 'whole', done: 1, target: 3 }
  assert.deepEqual(restore('{'), [])
  assert.deepEqual(restore(JSON.stringify([null, { ...row, done: 7 }, row, row])), [row])
}))
