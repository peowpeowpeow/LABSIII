const { toISODate, addDays } = require('../utils/helpers');
const fields = {
  donors: ['name', 'bloodType'],
  centers: ['name', 'address'],
  appointments: ['donorId', 'centerId', 'date', 'time', 'status']
};
const blood = /^(O|A|B|AB)[+-]$/;
const statuses = ['planned', 'done', 'cancelled'];

function fail(status, message, field) {
  throw Object.assign(new Error(message), { status, field, publicMessage: message });
}
function positive(value, key = 'id') {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(+value))
    fail(400, 'Ожидается целое положительное число', key);
  return +value;
}
function find(list, id) {
  const item = list.find(x => x.id === id);
  if (!item) fail(404, 'Запись не найдена');
  return item;
}

function validate(key, body, rows, current, partial) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length)
    fail(400, 'Нужен непустой объект JSON');
  for (const k of Object.keys(body)) {
    if (!fields[key].includes(k)) fail(400, 'Неизвестное или недоступное для записи поле', k);
  }
  // PATCH проверяется после объединения с текущей записью. Исходник не меняем.
  const input = partial ? { ...current, ...body } : body;
  const data = {};
  for (const k of fields[key]) {
    const v = input[k];
    if (k.endsWith('Id')) {
      if (!Number.isSafeInteger(v) || v < 1) fail(400, 'Нужен числовой идентификатор', k);
      const target = k === 'donorId' ? rows.donors : rows.centers;
      if (!target.some(x => x.id === v)) fail(400, 'Связанная запись не найдена', k);
      data[k] = v;
    } else {
      const max = k === 'address' ? 160 : 60;
      if (typeof v !== 'string' || !v.trim() || v.length > max)
        fail(400, 'Укажите непустую строку до ' + max + ' символов', k);
      data[k] = v.trim().replace(/\s+/gu, ' ');
    }
  }
  if (key === 'donors') {
    if (!/^\p{L}+(?:[-’']\p{L}+)*(?: \p{L}+(?:[-’']\p{L}+)*)+$/u.test(data.name))
      fail(400, 'Введите фамилию и имя буквами', 'name');
    if (!blood.test(data.bloodType)) fail(400, 'Недопустимая группа крови', 'bloodType');
  }
  if (key === 'centers' && (!/\p{L}/u.test(data.name) || !/\p{L}/u.test(data.address)))
    fail(400, 'Название и адрес должны содержать буквы');
  if (key === 'appointments') {
    const { date, time, status, donorId } = data;
    if (!statuses.includes(status)) fail(400, 'Неизвестный статус', 'status');
    const day = new Date(date + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(day) || day.toISOString().slice(0, 10) !== date)
      fail(400, 'Проверьте календарную дату', 'date');
    if (!/^(?:(?:0[89]|1[0-5]):(?:00|30)|16:00)$/.test(time))
      fail(400, 'Время с 08:00 до 16:00 с шагом 30 минут', 'time');
    const now = new Date();
    if (status === 'planned' && (new Date(date + 'T' + time) <= now || date > addDays(toISODate(now), 90)))
      fail(400, 'Выберите будущее время в пределах 90 дней', 'date');
    if (status === 'planned' && rows.appointments.some(a => a.id !== current?.id &&
        a.status === 'planned' && a.donorId === donorId && a.date === date))
      fail(409, 'Донор уже записан на этот день', 'date');
  }
  return data;
}
module.exports = { fields, validate, fail, positive, find, blood, statuses };
