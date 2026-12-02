const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const { User } = require('../models');

async function authenticate(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Токен не предоставлен' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await User.findByPk(decoded.id, { attributes: ['id', 'role', 'email'] });
        if (!user) return res.status(401).json({ error: 'Пользователь не найден' });
        req.user = { id: user.id, role: user.role, email: user.email };
        next();
    } catch (err) {
        if (err.name !== 'JsonWebTokenError' && err.name !== 'TokenExpiredError') return next(err);
        return res.status(401).json({ error: 'Недействительный токен' });
    }
}

function isAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ error: 'Не авторизован' });
    }
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Доступ запрещен' });
    }
    next();
}

module.exports = { authenticate, isAdmin };