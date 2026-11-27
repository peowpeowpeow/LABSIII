const { performance } = require('node:perf_hooks');

function logRequest(req, res, next) {
    const time = new Date().toISOString();
    const startedAt = performance.now();
    const { method, path } = req;

    res.once('finish', () => {
        console.log(JSON.stringify({
            time,
            method,
            path,
            status: res.statusCode,
            durationMs: Number((performance.now() - startedAt).toFixed(1))
        }));
    });

    next();
}

module.exports = logRequest;
