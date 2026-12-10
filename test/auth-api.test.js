const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { start, request } = require('../test-utils/http');

process.env.JWT_SECRET = 'test-only-secret-do-not-use-in-app';
const notifyPath = require.resolve('../mongo/notify');
require.cache[notifyPath] = { id: notifyPath, filename: notifyPath, loaded: true,
    exports: { notifyAdmins: async () => {} } };
const router = require('../routes/auth');
delete require.cache[notifyPath];

test('API авторизации: валидация, регистрация и вход', async (t) => {
    const http = await start(router, '/auth');
    t.after(http.close);
    const email = 'test@example.test';
    const data = (password) => ({ email, password, name: 'Тестовый донор' });

    await t.test('отсутствие пароля: 400', async () => {
        assert.equal((await request(http.base, '/register', { method: 'POST', body: { email } })).status, 400);
    });
    await t.test('короткий пароль: 400', async () => {
        assert.equal((await request(http.base, '/register', { method: 'POST', body: data('Test1') })).status, 400);
    });
    await t.test('нет заглавной буквы или цифры: 400', async () => {
        for (const password of ['test12345', 'Testpass']) {
            assert.equal((await request(http.base, '/register', { method: 'POST', body: data(password) })).status, 400);
        }
    });
    await t.test('повторная почта: 409', async (t) => {
        t.mock.method(User, 'findOne', async () => ({ id: 1 }));
        assert.equal((await request(http.base, '/register', { method: 'POST', body: data('Test12345') })).status, 409);
    });
    await t.test('новый аккаунт: 201 и роль user', async (t) => {
        t.mock.method(User, 'findOne', async () => null);
        t.mock.method(User, 'create', async (value) => ({ ...value, id: 21 }));
        const result = await request(http.base, '/register', { method: 'POST', body: data('Test12345') });
        assert.equal(result.status, 201);
        assert.equal(result.data.role, 'user');
        assert.equal(result.data.passwordHash, undefined);
    });
    await t.test('неверный пароль: 401; верный: JWT с id', async (t) => {
        const passwordHash = await bcrypt.hash('Test12345', 4);
        t.mock.method(User, 'findOne', async () => ({ id: 21, email, role: 'user', name: 'Тестовый донор', passwordHash }));
        assert.equal((await request(http.base, '/login', { method: 'POST', body: data('Wrong12345') })).status, 401);
        const result = await request(http.base, '/login', { method: 'POST', body: data('Test12345') });
        assert.equal(result.status, 200);
        assert.equal(jwt.verify(result.data.token, process.env.JWT_SECRET).id, 21);
    });
    await t.test('закрытый /me без токена: 401', async () => {
        assert.equal((await request(http.base, '/me')).status, 401);
    });
});