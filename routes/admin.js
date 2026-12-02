const express = require('express');
const { User } = require('../models');
const Donor = require('../mongo/models/Donor');
const { authenticate, isAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, isAdmin);

router.get('/overview', async (req, res, next) => {
    try {
        const [users, userCount, donors] = await Promise.all([
            User.findAll({ attributes: ['id', 'name', 'email', 'createdAt'], order: [['createdAt', 'DESC']], limit: 20 }),
            User.count({ where: { role: 'user' } }),
            Donor.find({}).select('fullName userId donations').sort({ createdAt: -1 })
        ]);
        const pending = [];
        const recent = [];
        let completed = 0;
        for (const donor of donors) {
            for (const donation of donor.donations) {
                if (donation.status === 'completed') {
                    completed += 1;
                    recent.push({ donorId: String(donor._id), fullName: donor.fullName, center: donation.center, volumeMl: donation.volumeMl, date: donation.completedAt || donation.date });
                }
                if (donation.status === 'planned') pending.push({ donorId: String(donor._id), fullName: donor.fullName, donationId: String(donation._id), center: donation.center, volumeMl: donation.volumeMl, date: donation.date });
            }
        }
        pending.sort((a, b) => new Date(b.date) - new Date(a.date));
        recent.sort((a, b) => new Date(b.date) - new Date(a.date));
        res.json({ users, userCount, donorCount: donors.length, completed, pending, recent: recent.slice(0, 20) });
    } catch (err) { next(err); }
});

module.exports = router;
