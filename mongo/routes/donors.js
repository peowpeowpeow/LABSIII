const express = require('express');
const Donor = require('../models/Donor');
const centers = require('../../config/transfusion-centers');
const mongoose = require('mongoose');
const { User } = require('../../models');
const { authenticate } = require('../../middleware/auth');
const { notifyAdmins, notifyUser } = require('../notify');

const router = express.Router();

const fixBloodType = (value) => String(value).replace(' ', '+');

const handleError = (err, res) => {
    if (err.status === 400) {
        return res.status(400).json({ error: err.message });
    }
    if (err.name === 'ValidationError') {
        const messages = Object.values(err.errors).map((e) => e.message).join('; ');
        return res.status(400).json({ error: messages });
    }
    if (['CastError', 'BSONError'].includes(err.name)) {
        return res.status(400).json({ error: 'Некорректный id' });
    }
    if (err.code === 11000) {
        return res.status(409).json({ error: 'Донор с таким email уже существует' });
    }
    console.error(err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
};

const donorRequired = ['fullName', 'bloodType', 'phone'];
const donorOptional = ['email', 'registrationDate', 'address', 'contraindications'];
const donationFields = ['date', 'volumeMl', 'center', 'status'];

function badRequest(message) {
    throw Object.assign(new Error(message), { status: 400 });
}

function selectFields(body, fields) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        badRequest('Тело запроса должно быть JSON-объектом');
    }
    return Object.fromEntries(fields.filter((key) => Object.hasOwn(body, key)).map((key) => [key, body[key]]));
}

function readDonor(body, partial) {
    const data = selectFields(body, [...donorRequired, ...donorOptional]);
    if (partial && !Object.keys(data).length) badRequest('Нет полей для обновления');
    for (const key of donorRequired) {
        if (partial && !Object.hasOwn(data, key)) continue;
        if (typeof data[key] !== 'string' || !data[key].trim()) badRequest(`Поле ${key} обязательно и должно быть строкой`);
    }
    for (const key of ['email', 'registrationDate']) {
        if (data[key] != null && typeof data[key] !== 'string') badRequest(`Поле ${key} должно быть строкой`);
    }
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) badRequest('Некорректный email');
    if (data.address != null) {
        const address = selectFields(data.address, ['city', 'street']);
        if (Object.values(address).some((value) => typeof value !== 'string')) badRequest('Город и улица должны быть строками');
        data.address = address;
    }
    if (data.contraindications != null &&
        (!Array.isArray(data.contraindications) || data.contraindications.some((item) => typeof item !== 'string'))) {
        badRequest('Противопоказания должны быть массивом строк');
    }
    return data;
}

function readDonation(body, required) {
    const data = selectFields(body, donationFields);
    for (const key of required) {
        if (!Object.hasOwn(data, key)) badRequest(`Поле ${key} обязательно`);
    }
    if (Object.hasOwn(data, 'volumeMl') && (!Number.isFinite(data.volumeMl) || data.volumeMl < 200 || data.volumeMl > 650)) {
        badRequest('Укажите объём от 200 до 650 мл числом');
    }
    for (const key of ['center', 'status']) {
        if (Object.hasOwn(data, key) && (typeof data[key] !== 'string' || !data[key].trim())) {
            badRequest(`Поле ${key} должно быть непустой строкой`);
        }
    }
    if (data.center) data.center = data.center.trim();
    if (Object.hasOwn(data, 'date') && (typeof data.date !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(data.date) || !Number.isFinite(Date.parse(data.date)))) {
        badRequest('Укажите дату в формате ISO 8601');
    }
    return data;
}

async function mayEditDonor(req, res, next) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Некорректный id' });
        const donor = await Donor.findById(req.params.id);
        if (!donor) return res.status(404).json({ error: 'Донор не найден' });
        if (req.user.role !== 'admin' && donor.userId !== Number(req.user.id)) {
            return res.status(403).json({ error: 'Можно изменять только свою карточку' });
        }
        req.editableDonor = donor;
        next();
    } catch (err) { handleError(err, res); }
}

router.use(authenticate);

router.get('/', async (req, res) => {
    try {
        const filter = {};
        if (req.query.bloodType) filter.bloodType = fixBloodType(req.query.bloodType);
        if (req.query.city) filter['address.city'] = req.query.city;
        if (req.query.contraindication) filter.contraindications = req.query.contraindication;

        const donors = await Donor.find(filter).sort({ createdAt: -1 });
        res.json(donors);
    } catch (err) {
        handleError(err, res);
    }
});

router.get('/centers', (req, res) => {
    res.json(centers);
});

router.get('/stats', async (req, res) => {
    try {
        const stats = await Donor.aggregate([
            { $unwind: '$donations' },
            { $match: { 'donations.status': 'completed' } },
            {
                $group: {
                    _id: '$bloodType',
                    donors: { $addToSet: '$_id' },
                    donorNames: { $addToSet: '$fullName' },
                    donationsCount: { $sum: 1 },
                    totalVolumeMl: { $sum: '$donations.volumeMl' }
                }
            },
            {
                $project: {
                    _id: 0,
                    bloodType: '$_id',
                    donorsCount: { $size: '$donors' },
                    donorNames: 1,
                    donationsCount: 1,
                    totalVolumeMl: 1
                }
            },
            { $sort: { totalVolumeMl: -1 } }
        ]);
        res.json(stats);
    } catch (err) {
        handleError(err, res);
    }
});

router.get('/accounts/unlinked', authenticate, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Доступ запрещён' });
    try {
        const users = await User.findAll({ where: { role: 'user' }, attributes: ['id', 'name', 'email'] });
        const linked = await Donor.distinct('userId', { userId: { $exists: true } });
        res.json(users.filter((user) => !linked.includes(user.id)));
    } catch (err) { handleError(err, res); }
});

router.patch('/:id/owner', async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Доступ запрещён' });
    try {
        const userId = Number(req.body?.userId);
        if (!Number.isSafeInteger(userId) || userId < 1) badRequest('Укажите пользователя');
        const user = await User.findByPk(userId);
        if (!user || user.role !== 'user') return res.status(404).json({ error: 'Пользователь не найден' });
        if (await Donor.exists({ userId, _id: { $ne: req.params.id } })) return res.status(409).json({ error: 'У пользователя уже есть карточка' });
        const donor = await Donor.findOneAndUpdate(
            { _id: req.params.id, userId: { $exists: false } },
            { $set: { userId } },
            { returnDocument: 'after', runValidators: true }
        );
        if (!donor) return res.status(409).json({ error: 'Карточка уже привязана или не найдена' });
        res.json(donor);
    } catch (err) { handleError(err, res); }
});

router.get('/stats/trends', async (req, res) => {
    try {
        const completed = [{ $unwind: '$donations' }, { $match: { 'donations.status': 'completed' } }];
        const [months, centerStats] = await Promise.all([
            Donor.aggregate([...completed, { $group: {
                _id: { $dateToString: { format: '%Y-%m', date: { $ifNull: ['$donations.completedAt', '$donations.date'] } } },
                count: { $sum: 1 }
            } }, { $sort: { _id: 1 } }, { $limit: 24 }]),
            Donor.aggregate([...completed, { $group: {
                _id: '$donations.center', volumeMl: { $sum: '$donations.volumeMl' }
            } }, { $sort: { volumeMl: -1 } }, { $limit: 10 }])
        ]);
        res.json({
            months: months.map((item) => ({ label: item._id, count: item.count })),
            centers: centerStats.map((item) => ({ name: item._id, volumeMl: item.volumeMl }))
        });
    } catch (err) { handleError(err, res); }
});

router.get('/:id', async (req, res) => {
    try {
        const donor = await Donor.findById(req.params.id);
        if (!donor) return res.status(404).json({ error: 'Донор не найден' });
        res.json(donor);
    } catch (err) {
        handleError(err, res);
    }
});

router.post('/', async (req, res) => {
    try {
        const data = readDonor(req.body, false);
        for (const key of donorOptional) {
            if (data[key] == null || data[key] === '') delete data[key];
        }
        if (req.user.role !== 'admin') {
            if (await Donor.exists({ userId: Number(req.user.id) })) return res.status(409).json({ error: 'У вас уже есть карточка донора' });
            data.userId = Number(req.user.id);
            data.email = req.user.email;
        }
        if (req.body.initialDonation != null) {
            const donation = readDonation(req.body.initialDonation, ['volumeMl', 'center']);
            if (!centers.includes(donation.center)) badRequest('Выберите центр переливания из списка');
            data.donations = [{ ...donation, status: 'planned' }];
        }
        const donor = await Donor.create(data);
        if (donor.donations.length) await announceAppointment(donor, donor.donations[0]);
        try {
            await notifyAdmins(`donor:${donor._id}`, `Добавлена карточка донора ${donor.fullName}`, `/catalog/${donor._id}`);
        } catch (notificationError) { console.error('Ошибка уведомления о карточке:', notificationError); }
        res.status(201).json(donor);
    } catch (err) {
        handleError(err, res);
    }
});

async function updateDonor(req, res) {
    try {
        const partial = req.method === 'PATCH';
        const data = readDonor(req.body, partial);
        const unset = {};
        const optional = req.baseUrl === '/donors' ? ['email', 'registrationDate'] : donorOptional;
        for (const key of optional) {
            if (partial && !Object.hasOwn(data, key)) continue;
            if (data[key] == null || data[key] === '') {
                unset[key] = 1;
                delete data[key];
            }
        }
        const donor = await Donor.findByIdAndUpdate(req.params.id, { $set: data, $unset: unset }, {
            returnDocument: 'after',
            runValidators: true
        });
        if (!donor) return res.status(404).json({ error: 'Донор не найден' });
        res.json(donor);
    } catch (err) {
        handleError(err, res);
    }
}

router.put('/:id', mayEditDonor, updateDonor);
router.patch('/:id', mayEditDonor, updateDonor);

router.delete('/:id', mayEditDonor, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.editableDonor.donations.some((donation) => donation.status === 'completed')) {
            return res.status(403).json({ error: 'Карточку с подтверждёнными сдачами удаляет только администратор' });
        }
        const donor = await Donor.findByIdAndDelete(req.params.id);
        if (!donor) return res.status(404).json({ error: 'Донор не найден' });
        res.status(204).send();
    } catch (err) {
        handleError(err, res);
    }
});

router.get('/:id/donations', async (req, res) => {
    try {
        const donor = await Donor.findById(req.params.id).select('donations');
        if (!donor) return res.status(404).json({ error: 'Донор не найден' });
        res.json(donor.donations);
    } catch (err) {
        handleError(err, res);
    }
});

router.get('/:id/donations/:donationId', async (req, res) => {
    try {
        const { id, donationId } = req.params;
        const donationObjectId = new mongoose.Types.ObjectId(donationId);
        const donor = await Donor.findById(id, { donations: { $elemMatch: { _id: donationObjectId } } });
        const donation = donor?.donations?.[0];
        if (!donation) return res.status(404).json({ error: 'Донация не найдена' });
        res.json(donation);
    } catch (err) {
        handleError(err, res);
    }
});

router.post('/:id/donations', mayEditDonor, async (req, res) => {
    try {
        const data = readDonation(req.body, ['volumeMl', 'center']);
        if (!centers.includes(data.center)) badRequest('Выберите центр переливания из списка');
        if (req.user.role !== 'admin' && data.status === 'completed') return res.status(403).json({ error: 'Подтвердить сдачу может администратор' });
        const donationId = new mongoose.Types.ObjectId();
        const record = { ...data, _id: donationId };
        if (data.status === 'completed') record.completedAt = data.date ? new Date(data.date) : new Date();
        const donor = await Donor.findByIdAndUpdate(req.params.id, { $push: { donations: record } }, {
            returnDocument: 'after',
            runValidators: true
        });
        if (!donor) return res.status(404).json({ error: 'Донор не найден' });
        
        if (data.status === 'completed') await announceDonation(donor, donor.donations.id(donationId));
        else await announceAppointment(donor, donor.donations.id(donationId));
        res.status(201).json(donor);
    } catch (err) {
        handleError(err, res);
    }
});

async function updateDonation(req, res) {
    try {
        const { id, donationId } = req.params;
        const full = req.method === 'PUT';
        const data = readDonation(req.body, full ? donationFields : []);
        if (req.user.role !== 'admin' && data.status === 'completed') return res.status(403).json({ error: 'Подтвердить сдачу может администратор' });
        const donationObjectId = new mongoose.Types.ObjectId(donationId);
        const previous = req.editableDonor.donations.id(donationObjectId);
        if (!previous) return res.status(404).json({ error: 'Донация не найдена' });
        if (req.user.role !== 'admin' && previous.status === 'completed') return res.status(403).json({ error: 'Подтверждённую сдачу изменяет только администратор' });
        const donationMatch = { _id: donationObjectId };
        const filter = { _id: id, donations: { $elemMatch: donationMatch } };
        const usesLegacyCenter = data.center !== undefined && !centers.includes(data.center);
        if (usesLegacyCenter) donationMatch.center = data.center;
        const update = {};
        for (const [key, value] of Object.entries(data)) {
            update[`donations.$[elem].${key}`] = value;
        }
        if (data.status === 'completed' && previous.status !== 'completed') {
            update['donations.$[elem].completedAt'] = new Date();
        }

        const increment = req.body.increaseVolumeMl;
        if (!full && increment !== undefined) {
            if (data.volumeMl !== undefined) badRequest('Укажите либо volumeMl, либо increaseVolumeMl');
            if (!Number.isFinite(increment)) badRequest('Приращение объёма должно быть числом');
            donationMatch.volumeMl = { $gte: 200 - increment, $lte: 650 - increment };
            update.$inc = { 'donations.$[elem].volumeMl': increment };
        }

        if (!Object.keys(update).length) badRequest('Нет данных для обновления');

        const donor = await Donor.findOneAndUpdate(
            filter,
            update,
            { 
                returnDocument: 'after',
                runValidators: true,
                arrayFilters: [{ 'elem._id': donationObjectId }]
            }
        );

        if (!donor && (usesLegacyCenter || update.$inc)) {
            const existing = await Donor.findById(id, { donations: { $elemMatch: { _id: donationObjectId } } });
            const donation = existing?.donations?.[0];
            if (donation && usesLegacyCenter && donation.center !== data.center) {
                badRequest('Выберите центр переливания из списка');
            }
            if (donation && update.$inc) badRequest('Итоговый объём должен быть от 200 до 650 мл');
        }
        if (!donor) return res.status(404).json({ error: 'Донация не найдена' });
        if (data.status === 'completed' && previous.status !== 'completed') await announceDonation(donor, donor.donations.id(donationObjectId));
        res.json(donor);
    } catch (err) {
        handleError(err, res);
    }
}

router.put('/:id/donations/:donationId', mayEditDonor, updateDonation);
router.patch('/:id/donations/:donationId', mayEditDonor, updateDonation);

router.delete('/:id/donations/:donationId', mayEditDonor, async (req, res) => {
    try {
        const previous = req.editableDonor.donations.id(req.params.donationId);
        if (!previous) return res.status(404).json({ error: 'Донация не найдена' });
        if (req.user.role !== 'admin' && previous.status === 'completed') return res.status(403).json({ error: 'Подтверждённую сдачу удаляет только администратор' });
        const donor = await Donor.findOneAndUpdate(
            { _id: req.params.id, 'donations._id': req.params.donationId },
            { $pull: { donations: { _id: req.params.donationId } } },
            { returnDocument: 'after' }
        );
        if (!donor) return res.status(404).json({ error: 'Донация не найдена' });
        res.json(donor);
    } catch (err) {
        handleError(err, res);
    }
});

async function announceAppointment(donor, donation) {
    if (!donation || donation.status !== 'planned') return;
    const key = `appointment:${donor._id}:${donation._id}`;
    const link = `/catalog/${donor._id}`;
    try {
        await Promise.all([
            notifyAdmins(key, `${donor.fullName} записан(а) на сдачу крови в центре ${donation.center}`, link),
            notifyUser(donor.userId, key, `Вы записаны на сдачу крови в центре ${donation.center}`, link)
        ]);
    } catch (err) { console.error('Ошибка уведомления о записи:', err); }
}

async function announceDonation(donor, donation) {
    if (!donation) return;
    const key = `donation:${donor._id}:${donation._id}`;
    const link = `/catalog/${donor._id}`;
    try {
        await Promise.all([
            notifyAdmins(key, `${donor.fullName} сдал(а) ${donation.volumeMl} мл крови в центре ${donation.center}`, link),
            notifyUser(donor.userId, key, `Вы сдали ${donation.volumeMl} мл крови в центре ${donation.center}`, link)
        ]);
    } catch (err) { console.error('Ошибка уведомления о сдаче:', err); }
}

module.exports = router;
