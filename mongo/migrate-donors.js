const { sequelize } = require('../models');
const MongoDonor = require('./models/Donor');

const migrationId = 'postgres-donors-to-mongo-v1';

async function migrateDonors() {
    const migrations = MongoDonor.db.collection('app_migrations');
    if (await migrations.findOne({ _id: migrationId })) return;

    let donors;
    try {
        const [rows] = await sequelize.query(
            'SELECT to_jsonb(donor) AS donor FROM public."Donors" AS donor ORDER BY donor.id'
        );
        donors = rows.map(({ donor }) => donor);
    } catch (err) {
        if (err.original?.code !== '42P01') throw err;
        donors = [];
    }

    await MongoDonor.init();
    let imported = 0;
    for (const donor of donors) {
        if (await MongoDonor.exists({ legacyPostgresId: donor.id })) continue;

        const email = donor.email?.trim().toLowerCase() || undefined;
        const fullName = donor.fullName?.trim();
        const phone = donor.phone?.trim();
        const contactFilter = { fullName, phone, legacyPostgresId: { $exists: false } };
        if (email) contactFilter.email = { $in: [null, ''] };

        let existing = email && await MongoDonor.findOne({ email }).select('+legacyPostgresId');
        if (!existing && fullName && phone) {
            const matches = await MongoDonor.find(contactFilter).limit(2);
            if (matches.length > 1) {
                throw new Error(`Несколько карточек MongoDB соответствуют донору PostgreSQL #${donor.id}`);
            }
            [existing] = matches;
        }

        if (existing) {
            if (existing.legacyPostgresId === donor.id) continue;
            const fields = { legacyPostgresId: donor.id };
            if (!existing.registrationDate && donor.registrationDate) {
                fields.registrationDate = donor.registrationDate;
            }
            if (!existing.email && email) fields.email = email;

            const result = await MongoDonor.updateOne(
                { _id: existing._id, legacyPostgresId: { $exists: false } },
                { $set: fields },
                { runValidators: true, timestamps: false }
            );
            if (!result.matchedCount) {
                throw new Error(`Конфликт при переносе донора PostgreSQL #${donor.id}`);
            }
            continue;
        }

        await MongoDonor.create({
            fullName,
            phone,
            email,
            bloodType: donor.bloodType,
            registrationDate: donor.registrationDate,
            legacyPostgresId: donor.id,
            createdAt: donor.createdAt,
            updatedAt: donor.updatedAt
        });
        imported++;
    }

    await migrations.updateOne(
        { _id: migrationId },
        { $setOnInsert: { completedAt: new Date() } },
        { upsert: true }
    );
    console.log(`Перенос доноров завершён. Проверено: ${donors.length}, новых карточек: ${imported}`);
}

module.exports = migrateDonors;
