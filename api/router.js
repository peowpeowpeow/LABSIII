const express = require('express');
const controller = require('./controller');
const { fields, fail } = require('./validation');
const createStore = require('./store');

module.exports = function createRouter(store = createStore()) {
  const api = express.Router();
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.user?.isAuthenticated)
      fail(401, 'Для изменения данных нужен параметр auth=1');
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json'))
      fail(415, 'Требуется Content-Type application/json');
    next();
  });
  api.use(express.json({ limit: '10kb' }));
  for (const key of Object.keys(fields)) {
    const c = controller(store, key);
    api.route('/' + key).get(c.list).post(c.create);
    api.route('/' + key + '/:id').get(c.detail).put(c.update).patch(c.update).delete(c.remove);
    if (key === 'donors') api.get('/donors/:id/appointments', c.visits);
  }
  api.use(() => fail(404, 'Маршрут API не найден'));
  api.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = [400, 401, 404, 409, 413, 415].includes(err.status) ? err.status : 500;
    if (status === 500) console.error(err);
    const messages = { 400: 'Некорректный запрос или JSON', 413: 'Превышен размер тела',
      415: 'Неподдерживаемый формат', 500: 'Внутренняя ошибка сервера' };
    res.status(status).json({ error: { status, message: err.publicMessage || messages[status], field: err.field } });
  });
  return api;
};
