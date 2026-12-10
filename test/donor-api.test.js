const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const Donor = require('../mongo/models/Donor');
const { start, request } = require('../test-utils/http');

process.env.JWT_SECRET = 'test-only-secret-do-not-use-in-app';
const notifyPath = require.resolve('../mongo/notify');
require.cache[notifyPath] = { id: notifyPath, filename: notifyPath, loaded: true,
    exports: { notifyAdmins: async () => {}, notifyUser: async () => {} } };
const router = require('../mongo/routes/donors');
delete require.cache[notifyPath];

const ownerToken = jwt.sign({ id: 21 }, process.env.JWT_SECRET);
const strangerToken = jwt.sign({ id: 22 }, process.env.JWT_SECRET);
const adminToken = jwt.sign({ id: 23 }, process.env.JWT_SECRET);
const id = '507f1f77bcf86cd799439011';
const donationId = '507f1f77bcf86cd799439012';
const entry = { _id: donationId, volumeMl: 450, center: 'Учебный центр', date: new Date('2026-12-20'), status: 'planned' };
const donor = new Donor({ _id: id, fullName: 'Тестовый донор', bloodType: 'A+', phone: '+375291112233', userId: 21, donations: [entry] });

test('API доноров: права, ввод и аналитика', async (t) => {
    t.mock.method(User, 'findByPk', async (id) => ({ id, email: `${id}@example.test`, role: id === 23 ? 'admin' : 'user' }));
    const http = await start(router, '/mongo/donors');
    t.after(http.close);

    await t.test('каталог без токена: 401', async () => {
        assert.equal((await request(http.base, '/')).status, 401);
    });
    await t.test('чужую карточку нельзя изменить: 403', async (t) => {
        t.mock.method(Donor, 'findById', async () => donor);
        const response = await request(http.base, `/${id}`, { method: 'PATCH', token: strangerToken, body: { fullName: 'Изменено' } });
        assert.equal(response.status, 403);
    });
    await t.test('чужой пользователь не может добавить донацию: 403', async (t) => {
        t.mock.method(Donor, 'findById', async () => donor);
        assert.equal((await request(http.base, `/${id}/donations`, { method: 'POST', token: strangerToken,
            body: { volumeMl: 450, center: 'Учебный центр' } })).status, 403);
    });
    await t.test('объём вне границ: 400 без сохранения', async (t) => {
        t.mock.method(Donor, 'findById', async () => donor);
        const save = t.mock.method(Donor, 'findByIdAndUpdate', async () => { throw new Error('Сохранение недопустимо'); });
        for (const volumeMl of [199, 651]) {
            const result = await request(http.base, `/${id}/donations`, { method: 'POST', token: ownerToken,
                body: { volumeMl, center: 'Учебный центр' } });
            assert.equal(result.status, 400);
        }
        assert.equal(save.mock.callCount(), 0);
    });
    await t.test('обычный пользователь не подтверждает сдачу: 403', async (t) => {
        t.mock.method(Donor, 'findById', async () => donor);
        const result = await request(http.base, `/${id}/donations/${donationId}`,
            { method: 'PATCH', token: ownerToken, body: { status: 'completed' } });
        assert.equal(result.status, 403);
    });
    await t.test('администратор подтверждает именно выбранную запись', async (t) => {
        t.mock.method(Donor, 'findById', async () => donor);
        let filter, update;
        t.mock.method(Donor, 'findOneAndUpdate', async (f, u) => {
            filter = f;
            update = u;
            return donor;
        });
        const result = await request(http.base, `/${id}/donations/${donationId}`,
            { method: 'PATCH', token: adminToken, body: { status: 'completed' } });
        assert.equal(result.status, 200);
        assert.equal(String(filter.donations.$elemMatch._id), donationId);
        assert.equal(update['donations.$[elem].status'], 'completed');
        assert.ok(update['donations.$[elem].completedAt'] instanceof Date);
    });
    await t.test('запрос аналитики фильтрует planned', async (t) => {
        const aggregate = t.mock.method(Donor, 'aggregate', async () => []);
        assert.equal((await request(http.base, '/stats', { token: ownerToken })).status, 200);
        assert.deepEqual(aggregate.mock.calls[0].arguments[0][1], { $match: { 'donations.status': 'completed' } });
    });
});