const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    recipientId: { type: Number, required: true, index: true },
    eventKey: { type: String, required: true, unique: true },
    message: { type: String, required: true },
    link: { type: String, default: '' },
    readAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Notification', notificationSchema);
