const { validate, fail, positive, find, blood, statuses } = require('./validation');
const collator = new Intl.Collator('ru', { sensitivity: 'accent', numeric: true });

function select(key, list, query) {
  const filters = { donors: ['q', 'bloodType'], centers: ['q'], appointments: ['donorId', 'centerId', 'status'] };
  for (const [k, v] of Object.entries(query)) {
    if (![...filters[key], 'auth', 'sort', 'order', 'page', 'limit'].includes(k) ||
        typeof v !== 'string' || !v.trim() || v.length > 100) fail(400, 'Проверьте параметр', k);
  }
  const { q, bloodType, status, order = 'asc', page = '1', limit = '20' } = query;
  const sort = query.sort ?? (key === 'appointments' ? 'date' : 'name');
  if (!['asc', 'desc'].includes(order) || !['id', key === 'appointments' ? 'date' : 'name'].includes(sort))
    fail(400, 'Недопустимая сортировка');
  if (bloodType && !blood.test(bloodType)) fail(400, 'Проверьте группу крови', 'bloodType');
  if (status && !statuses.includes(status)) fail(400, 'Проверьте статус', 'status');
  const p = positive(page, 'page'), size = positive(limit, 'limit');
  if (size > 100) fail(400, 'Максимальный размер страницы — 100', 'limit');
  const ids = ['donorId', 'centerId'].filter(k => query[k]).map(k => [k, positive(query[k], k)]);
  const result = list.filter(x => (!q || x.name.toLowerCase().includes(q.trim().toLowerCase())) &&
    (!bloodType || x.bloodType === bloodType) && (!status || x.status === status) &&
    ids.every(([k, v]) => x[k] === v));
  const value = x => sort === 'date' ? x.date + x.time : x[sort];
  result.sort((a, b) => (order === 'desc' ? -1 : 1) * (collator.compare(value(a), value(b)) || a.id - b.id));
  return { items: result.slice((p - 1) * size, p * size), total: result.length, page: p, limit: size };
}

// Один набор CRUD-обработчиков для трёх ресурсов с разными правилами проверки.
module.exports = function controller(store, key) {
  const { rows } = store;
  const list = rows[key];
  const get = req => find(list, positive(req.params.id));
  return {
    list: (req, res) => res.json(select(key, list, req.query)),
    detail: (req, res) => res.json(get(req)),
    visits(req, res) {
      const donor = get(req);
      res.json(select('appointments', rows.appointments.filter(a => a.donorId === donor.id), req.query));
    },
    create(req, res) {
      const data = validate(key, req.body, rows);
      const item = { id: store.nextId(key), ...data };
      list.push(item);
      res.status(201).location('/api/' + key + '/' + item.id).json(item);
    },
    update(req, res) {
      const item = get(req);
      const data = validate(key, req.body, rows, item, req.method === 'PATCH');
      Object.assign(item, data);
      res.json(item);
    },
    remove(req, res) {
      const item = get(req);
      const ref = { donors: 'donorId', centers: 'centerId' }[key];
      if (ref && rows.appointments.some(a => a[ref] === item.id))
        fail(409, 'Сначала удалите связанные визиты или измените их привязку');
      list.splice(list.indexOf(item), 1);
      res.status(204).end();
    }
  };
};
