const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const Donor = require('../mongo/models/Donor');
const Notification = require('../mongo/models/Notification');
const { start, request } = require('../test-utils/http');

process.env.JWT_SECRET = 'test-only-secret-do-not-use-in-app';
const notificationRouter = require('../mongo/routes/notifications');
const adminRouter = require('../routes/admin');
const { notifyAdmins, notifyUser } = require('../mongo/notify');
const userToken = jwt.sign({ id: 21 }, process.env.JWT_SECRET);
const adminToken = jwt.sign({ id: 23 }, process.env.JWT_SECRET);
const id = '507f1f77bcf86cd799439013';

test('уведомления и сводка администратора', async (t) => {
    t.mock.method(User, 'findByPk', async (id) => ({ id, email: `${id}@example.test`, role: id === 23 ? 'admin' : 'user' }));
    const n = await start(notificationRouter, '/notifications');
    const a = await start(adminRouter, '/admin');
    t.after(async () => { await n.close(); await a.close(); });

    await t.test('без токена нельзя читать уведомления: 401', async () => {
        assert.equal((await request(n.base, '/')).status, 401);
    });
    await t.test('отметка уведомления ограничена текущим адресатом', async (t) => {
        let query;
        t.mock.method(Notification, 'findOneAndUpdate', async (filter) => { query = filter; return null; });
        assert.equal((await request(n.base, `/${id}/read`, { method: 'PATCH', token: userToken })).status, 404);
        assert.equal(query.recipientId, 21);
        assert.equal(query._id, id);
    });
    await t.test('прочитать все меняет только уведомления текущего пользователя', async (t) => {
        const update = t.mock.method(Notification, 'updateMany', async () => ({}));
        assert.equal((await request(n.base, '/read-all', { method: 'PATCH', token: userToken })).status, 200);
        assert.deepEqual(update.mock.calls[0].arguments[0], { recipientId: 21, readAt: null });
    });
    await t.test('уведомление пользователю имеет устойчивый ключ события', async (t) => {
        const update = t.mock.method(Notification, 'updateOne', async () => ({}));
        await notifyUser(21, 'donation:1:2', 'Сдача подтверждена');
        assert.deepEqual(update.mock.calls[0].arguments[0], { eventKey: 'donation:1:2:user:21' });
        assert.deepEqual(update.mock.calls[0].arguments[2], { upsert: true });
    });
    await t.test('адресаты admin выбираются по роли', async (t) => {
        t.mock.method(User, 'findAll', async () => [{ id: 23 }, { id: 24 }]);
        const update = t.mock.method(Notification, 'updateOne', async () => ({}));
        await notifyAdmins('donation:1:2', 'Сдача подтверждена');
        assert.deepEqual(update.mock.calls.map((c) => c.arguments[0].eventKey),
            ['donation:1:2:admin:23', 'donation:1:2:admin:24']);
    });
    await t.test('обычный пользователь не видит сводку: 403', async () => {
        assert.equal((await request(a.base, '/overview', { token: userToken })).status, 403);
    });
    await t.test('очередь содержит planned, итоги — только completed', async (t) => {
        t.mock.method(User, 'findAll', async () => []);
        t.mock.method(User, 'count', async () => 1);
        const donors = [{ _id: id, fullName: 'Тестовый донор', donations: [
            { _id: 'a', status: 'planned', center: 'Центр', volumeMl: 450, date: new Date('2026-12-20') },
            { _id: 'b', status: 'completed', center: 'Центр', volumeMl: 200, date: new Date('2026-12-01') },
            { _id: 'c', status: 'cancelled', center: 'Центр', volumeMl: 300, date: new Date('2026-12-02') }
        ] }];
        t.mock.method(Donor, 'find', () => ({ select: () => ({ sort: async () => donors }) }));
        const result = await request(a.base, '/overview', { token: adminToken });
        assert.equal(result.status, 200);
        assert.equal(result.data.completed, 1);
        assert.equal(result.data.pending.length, 1);
        assert.equal(result.data.recent.length, 1);
    });
});