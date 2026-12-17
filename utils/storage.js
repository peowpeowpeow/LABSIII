const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { AppError } = require('./appError');
const { DONATION_TYPES, STATUSES, CENTERS, BLOOD_GROUPS, RH_FACTORS } = require('./helpers');

const root = path.join(__dirname, '..');
const primary = path.join(root, 'data/donations.json');
const backup = path.join(root, 'recovery/donations.json');
const marker = path.join(root, '.store-initialized');
const donations = [];
let lastCreatedMs = 0;

function valid(d) {
  return d && Number.isSafeInteger(d.id) && d.id > 0 &&
    ['donorName', 'phone', 'donationDate', 'donationTime'].every(
      key => typeof d[key] === 'string' && d[key].trim()) &&
    Number.isFinite(Date.parse(d.createdAt)) && Number.isFinite(d.volume) &&
    Object.hasOwn(DONATION_TYPES, d.donationType) && Object.hasOwn(STATUSES, d.status) &&
    Object.hasOwn(CENTERS, d.center) && Object.hasOwn(BLOOD_GROUPS, d.bloodGroup) &&
    Object.hasOwn(RH_FACTORS, d.rhFactor);
}

function read(file) {
  try {
    if (!fs.lstatSync(file).isFile()) return { error: 'путь занят папкой или ссылкой' };
    const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(rows) || !rows.every(valid) ||
        new Set(rows.map(d => d.id)).size !== rows.length) {
      return { error: 'нарушена структура данных' };
    }
    return { rows };
  } catch (e) {
    if (e.code === 'ENOENT') return { missing: true };
    return { error: e instanceof SyntaxError ? 'повреждён JSON' : 'нет доступа к файлу' };
  }
}

// Замена только после успешной записи временного файла в том же каталоге.
function replace(file, rows) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(rows, null, 2), { flag: 'wx' });
    fs.renameSync(tmp, file);
    return true;
  } catch (e) {
    console.error('[Хранилище]', file, e.code);
    try { fs.unlinkSync(tmp); } catch { /* файл не создан */ }
    return false;
  }
}

function failure(message) {
  return new AppError(500, message,
    'Проверьте доступ к папкам данных и резервных копий. Сохраните имеющиеся файлы для восстановления.');
}

// Приложение только добавляет строки. Короткая копия должна быть началом длинной.
function latest(a, b) {
  if (!a) return b;
  if (!b) return a;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (!short.every((d, i) => isDeepStrictEqual(d, long[i]))) {
    throw failure('Копии записей расходятся. Автоматическая замена остановлена.');
  }
  return long;
}

function repair(file, state, rows) {
  if (state.rows?.length === rows.length) return true;
  if (state.error) {
    if (!['повреждён JSON', 'нарушена структура данных'].includes(state.error)) return false;
    try { fs.copyFileSync(file, file + '.invalid-' + randomUUID(), fs.constants.COPYFILE_EXCL); }
    catch { return false; }
  }
  return replace(file, rows);
}

function load() {
  const main = read(primary);
  const copy = read(backup);
  let rows = latest(main.rows, copy.rows);
  if (donations.length) rows = latest(rows, donations);
  if (!rows) {
    if (main.missing && copy.missing && readMarkerMissing()) {
      rows = read(path.join(root, 'data/seed.json')).rows;
    }
    if (!rows) throw failure('Не удалось прочитать записи и резервную копию. ' +
      (main.error || 'Основной файл отсутствует') + '.');
  }
  const mainOK = repair(primary, main, rows);
  const copyOK = repair(backup, copy, rows);
  if (mainOK || copyOK) {
    try { fs.writeFileSync(marker, '1', { flag: 'wx' }); }
    catch (e) { if (e.code !== 'EEXIST') console.error('[Метка]', e.code); }
  }
  if (rows !== donations) {
    donations.length = 0;
    for (const row of rows) {
      donations.push(row);
      lastCreatedMs = Math.max(lastCreatedMs, Date.parse(row.createdAt));
    }
  }
  if (!mainOK || !copyOK) return 'Хранилище доступно частично. ' +
    (main.error || copy.error || 'Не удалось обновить копию') +
    '. Добавление временно приостановлено.';
  return null;
}

function readMarkerMissing() {
  try { fs.lstatSync(marker); return false; }
  catch (e) { return e.code === 'ENOENT'; }
}

function add(data) {
  if (load()) throw failure('Новая запись не сохранена. Одна из копий недоступна.');
  const id = donations.reduce((n, d) => Math.max(n, d.id), 0) + 1;
  lastCreatedMs = Math.max(Date.now(), lastCreatedMs + 1);
  const row = { ...data, id, status: 'planned', createdAt: new Date(lastCreatedMs).toISOString() };
  const rows = [...donations, row];
  if (!replace(primary, rows)) throw failure('Не удалось сохранить запись в основном файле.');
  donations.push(row);
  if (!replace(backup, rows)) console.error('[Данные] Запись сохранена только в основном файле');
  return row;
}

function findById(id) { return donations.find(d => d.id === id); }
module.exports = { donations, load, add, findById };
