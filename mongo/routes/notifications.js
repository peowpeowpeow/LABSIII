const express = require('express');
const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const { authenticate } = require('../../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
    try {
        const recipientId = Number(req.user.id);
        const [items, unread] = await Promise.all([
            Notification.find({ recipientId }).sort({ createdAt: -1 }).limit(100),
            Notification.countDocuments({ recipientId, readAt: null })
        ]);
        res.json({ items, unread });
    } catch (err) { next(err); }
});

router.patch('/read-all', async (req, res, next) => {
    try {
        await Notification.updateMany({ recipientId: Number(req.user.id), readAt: null }, { $set: { readAt: new Date() } });
        res.json({ success: true });
    } catch (err) { next(err); }
});

router.patch('/:id/read', async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Некорректный id' });
        const item = await Notification.findOneAndUpdate(
            { _id: req.params.id, recipientId: Number(req.user.id) },
            { $set: { readAt: new Date() } },
            { returnDocument: 'after' }
        );
        if (!item) return res.status(404).json({ error: 'Уведомление не найдено' });
        res.json(item);
    } catch (err) { next(err); }
});

module.exports = router;
