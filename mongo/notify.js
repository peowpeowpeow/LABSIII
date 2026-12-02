const Notification = require('./models/Notification');
const { User } = require('../models');

async function notifyAdmins(eventKey, message, link = '') {
    const admins = await User.findAll({ where: { role: 'admin' }, attributes: ['id'] });
    await Promise.all(admins.map((admin) => Notification.updateOne(
        { eventKey: `${eventKey}:admin:${admin.id}` },
        { $setOnInsert: { recipientId: admin.id, message, link } },
        { upsert: true }
    )));
}

async function notifyUser(recipientId, eventKey, message, link = '') {
    if (!recipientId) return;
    await Notification.updateOne(
        { eventKey: `${eventKey}:user:${recipientId}` },
        { $setOnInsert: { recipientId, message, link } },
        { upsert: true }
    );
}

module.exports = { notifyAdmins, notifyUser };
