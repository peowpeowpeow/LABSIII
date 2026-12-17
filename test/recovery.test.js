const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pz21-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const folder of ['utils', 'config']) {
    fs.cpSync(path.join(__dirname, '..', folder), path.join(dir, folder), { recursive: true });
  }
  fs.mkdirSync(path.join(dir, 'data'));
  fs.copyFileSync(path.join(__dirname, '../data/seed.json'), path.join(dir, 'data/seed.json'));
  return dir;
}

test('Журнал: удаление, переименование и папка с посторонним документом', t => {
  const dir = sandbox(t);
  const journal = require(path.join(dir, 'utils/journal'));
  const file = path.join(dir, 'logs/requests.log');
  journal.write('one');
  fs.renameSync(file, file + '_');
  journal.write('two');
  assert.match(fs.readFileSync(file, 'utf8'), /two/);
  fs.rmSync(path.dirname(file), { recursive: true });
  journal.write('three');
  fs.unlinkSync(file);
  fs.mkdirSync(file);
  fs.writeFileSync(path.join(file, 'document'), 'keep');
  journal.write('four');
  assert.match(fs.readFileSync(path.join(dir, 'recovery/requests.log'), 'utf8'), /four/);
  assert.equal(fs.readFileSync(path.join(file, 'document'), 'utf8'), 'keep');
});

test('После перезапуска восстанавливаются и новые записи', t => {
  const dir = sandbox(t);
  const modulePath = require.resolve(path.join(dir, 'utils/storage'));
  const main = path.join(dir, 'data/donations.json');
  const copy = path.join(dir, 'recovery/donations.json');
  const store = require(modulePath);
  store.load();
  const { id, ...data } = store.donations[0];
  const row = store.add({ ...data, donorName: 'Ёлкин Иван' });
  for (const damage of [null, '{', '[]', '[null]']) {
    if (damage === null) fs.unlinkSync(main);
    else fs.writeFileSync(main, damage);
    delete require.cache[modulePath];
    const fresh = require(modulePath);
    fresh.load();
    assert.deepEqual(fresh.findById(row.id), row);
    assert.deepEqual(fs.readFileSync(main), fs.readFileSync(copy));
  }
  const saved = fs.readFileSync(copy);
  fs.unlinkSync(main);
  fs.mkdirSync(main);
  assert.throws(() => store.add(data), { status: 500 });
  assert.deepEqual(fs.readFileSync(copy), saved);
  fs.renameSync(copy, copy + '.hold');
  delete require.cache[modulePath];
  assert.throws(() => require(modulePath).load(), { status: 500 });
});
