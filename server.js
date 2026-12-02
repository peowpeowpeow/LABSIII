require('dotenv').config({ path: './blood_donation.env' });
require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');
const { sequelize, User } = require('./models');
const connectMongo = require('./mongo/db');
const migrateDonors = require('./mongo/migrate-donors');
const { authenticate } = require('./middleware/auth');
const logRequest = require('./middleware/logger');
const mongoose = require('mongoose');
const Donor = require('./mongo/models/Donor');
const Notification = require('./mongo/models/Notification');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const adminRoutes = require('./routes/admin');
const mongoDonorRoutes = require('./mongo/routes/donors');
const notificationRoutes = require('./mongo/routes/notifications');
const initSocket = require('./socket');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(logRequest);

app.use(cors({
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

app.get('/health', async (req, res) => {
    const mongo = mongoose.connection.readyState === 1 ? 'up' : 'down';
    try {
        await sequelize.authenticate();
        res.status(mongo === 'up' ? 200 : 503).json({
            status: mongo === 'up' ? 'ok' : 'error',
            postgres: 'up',
            mongo
        });
    } catch (err) {
        res.status(503).json({ status: 'error', postgres: 'down', mongo });
    }
});

app.use('/auth', authRoutes);
app.use('/profile', profileRoutes);
app.use('/admin', adminRoutes);
app.use('/mongo/donors', mongoDonorRoutes);
app.use('/notifications', notificationRoutes);

app.use('/donors', (req, res, next) => {
    if (['GET', 'HEAD'].includes(req.method)) return next();
    authenticate(req, res, next);
}, (req, res, next) => {
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && /^\/(?:[^/]+\/?)?$/.test(req.path)) {
        const fields = ['fullName', 'bloodType', 'phone', 'email', 'registrationDate', 'initialDonation'];
        const body = req.body || {};
        req.body = Object.fromEntries(fields.filter((key) => Object.hasOwn(body, key))
            .map((key) => [key, body[key]]));
    }
    next();
}, mongoDonorRoutes);

app.use((req, res) => {
    res.status(404).json({ error: 'Маршрут не найден' });
});

app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Некорректный JSON' });
    }
    console.error(err.stack);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

async function start() {
    await sequelize.authenticate();
    await User.sync({ alter: { drop: false } });
    await connectMongo();
    if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB недоступна');
    }
    await Promise.all([Donor.init(), Notification.init()]);
    await migrateDonors();

    const server = http.createServer(app);
    initSocket(server);

    server.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

start().catch((err) => {
    console.error('Ошибка запуска приложения:', err.message);
    process.exit(1);
});
