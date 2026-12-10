const express = require('express');

async function start(router, prefix) {
    const app = express();
    app.use(express.json());
    app.use(prefix, router);
    app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}${prefix}`;
    return { base, close: () => new Promise((resolve, reject) => server.close((e) => e ? reject(e) : resolve())) };
}

async function request(base, path, { method = 'GET', token, body } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + path, {
        method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
}

module.exports = { start, request };