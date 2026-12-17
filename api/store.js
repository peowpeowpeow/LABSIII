const { toISODate, addDays } = require('../utils/helpers');

// Каждый запуск сервера и каждый тест получает независимые учебные данные.
module.exports = function createStore() {
  const tomorrow = addDays(toISODate(new Date()), 1);
  const rows = {
    donors: [
      { id: 1, name: 'Орлова Анна', bloodType: 'A+' },
      { id: 2, name: 'Белов Артём', bloodType: 'O-' },
      { id: 3, name: 'Зайцева Дарья', bloodType: 'AB+' }
    ],
    centers: [
      { id: 1, name: 'Центр Север', address: 'Минск, ул. Примерная, 1' },
      { id: 2, name: 'Центр Юг', address: 'Гомель, ул. Учебная, 2' }
    ],
    appointments: [
      { id: 1, donorId: 1, centerId: 2, date: tomorrow, time: '10:00', status: 'planned' },
      { id: 2, donorId: 2, centerId: 1, date: tomorrow, time: '09:30', status: 'planned' }
    ]
  };
  const last = Object.fromEntries(Object.entries(rows).map(([key, arr]) => [key, arr.length]));
  return { rows, nextId: key => ++last[key] };
};
