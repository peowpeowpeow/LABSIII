const test = require('node:test');
const assert = require('node:assert/strict');
const Donor = require('../mongo/models/Donor');

function donor(donations) {
    return new Donor({ fullName: 'Тестовый донор', bloodType: 'A+', phone: '+375291112233', donations });
}

function donation(volumeMl, status) {
    return { date: new Date('2026-12-20'), center: 'Учебный центр', volumeMl, ...(status ? { status } : {}) };
}

test('модель отклоняет объёмы 199 и 651 мл', async () => {
    for (const volume of [199, 651]) await assert.rejects(donor([donation(volume)]).validate());
});

test('модель принимает граничные объёмы и 450 мл', async () => {
    for (const volume of [200, 450, 650]) await donor([donation(volume)]).validate();
});

test('новая донация получает статус planned', () => {
    assert.equal(donor([donation(450)]).donations[0].status, 'planned');
});

test('виртуальное поле суммирует только completed', () => {
    assert.equal(donor([donation(450, 'planned'), donation(450, 'completed'), donation(450, 'cancelled')]).totalVolumeMl, 450);
});