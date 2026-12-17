const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { auth } = require('../middleware/auth');
const createRouter = require('../api/router');
const createStore = require('../api/store');

async function client(t, store = createStore()) {
  const app = express();
  app.use(auth);
  app.use('/api', createRouter(store));
  const server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  return async (url, status, method = 'GET', body, guest = false) => {
    const path = new URL('/api/' + url, 'http://127.0.0.1:' + server.address().port);
    if (!guest) path.searchParams.set('auth', '1');
    const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body) });
    assert.equal(r.status, status, method + ' ' + path);
    if (status === 204) return assert.equal(await r.text(), '');
    const output = await r.json();
    if (status >= 400) assert.equal(output.error.status, status);
    if (status === 201) assert.equal(r.headers.get('location'), path.pathname + '/' + output.id);
    return output;
  };
}

const samples = {
  donors: [{ name: 'Ёлкина Анна', bloodType: 'O+' }, { bloodType: 'O-' }],
  centers: [{ name: 'Центр', address: 'Минск' }, { address: 'Брест' }],
  appointments: [{ donorId: 1, centerId: 2, date: '2025-01-01', time: '10:00', status: 'done' }, { status: 'cancelled' }]
};
for (const [resource, [body, patch]] of Object.entries(samples)) {
  test(resource + ' — создание, чтение, PATCH, PUT и удаление', async t => {
    const call = await client(t);
    const before = await call(resource, 200);
    const item = await call(resource, 201, 'POST', body);
    const url = resource + '/' + item.id;
    assert.equal((await call(resource, 200)).total, before.total + 1);
    assert.deepEqual(await call(url, 200), item);
    await call(url, 400, 'PUT', patch);
    await call(url, 400, 'PATCH', { id: 8 });
    assert.deepEqual(await call(url, 200), item);
    assert.deepEqual(await call(url, 200, 'PATCH', patch), { ...item, ...patch });
    assert.deepEqual(await call(url, 200, 'PUT', body), item);
    await call(url, 204, 'DELETE');
    await call(url, 404);
    await call(url, 404, 'DELETE');
  });
}
test('Сортировка, поиск, знак плюс и постраничная выдача', async t => {
  const call = await client(t);
  assert.deepEqual((await call('donors', 200)).items.map(x => x.id), [2, 3, 1]);
  assert.equal((await call('donors?q=орл&bloodType=A%2B', 200)).total, 1);
  assert.equal((await call('donors?order=desc&limit=1&page=2', 200)).items[0].id, 3);
  for (const q of ['limit=101', 'page=0', 'q=a&q=b', 'sort=unknown']) await call('donors?' + q, 400);
});
test('Связи, дубли и контроль дат', async t => {
  const call = await client(t);
  const { items } = await call('donors/1/appointments', 200);
  const { id, ...visit } = items[0];
  await call('appointments', 409, 'POST', visit);
  await call('appointments', 400, 'POST', { ...visit, donorId: 999 });
  await call('appointments/1', 400, 'PATCH', { date: '2026-02-30' });
  await call('appointments/1', 400, 'PATCH', { time: '08:15' });
  await call('centers/2', 409, 'DELETE');
  await call('donors/1', 409, 'DELETE');
  assert.deepEqual(await call('appointments/' + id, 200), items[0]);
});
test('Гость, неверный JSON, типы и ограничения размера', async t => {
  const call = await client(t);
  await call('donors', 401, 'POST', samples.donors[0], true);
  for (const bad of ['{', [], {}, { name: '   ' }, { name: 7 }, { bloodType: 'X+' }])
    await call('donors/1', 400, 'PATCH', bad);
  await call('donors', 413, 'POST', { name: 'a'.repeat(11000) });
  await call('donors/1abc', 400);
  await call('missing', 404);
});
test('Ошибка сервера скрывает технические подробности', async t => {
  const store = createStore();
  const log = t.mock.method(console, 'error', () => {});
  store.nextId = () => { throw new Error('test-internal'); };
  const call = await client(t, store);
  const result = await call('donors', 500, 'POST', samples.donors[0]);
  assert.doesNotMatch(JSON.stringify(result), /test-internal/);
  assert.equal(log.mock.callCount(), 1);
  assert.equal((await call('donors', 200)).total, 3);
});
