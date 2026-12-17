const journal = require('../utils/journal');

// Логирование запроса в консоль и в файл logs/requests.log: время, метод, URL, затем статус и длительность
function logger(req, res, next) {
  const startedAt = process.hrtime.bigint();
  const time = new Date().toLocaleString('ru-RU');
  const line = `[${time}] --> ${req.method} ${req.originalUrl}`;

  console.log(line);
  res.locals.logWarning = journal.write(line);

  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const done = `[${time}] <-- ${req.method} ${req.originalUrl} ${res.statusCode} (${ms.toFixed(1)} мс)`;
    console.log(done);
    journal.write(done);
  });

  next();
}

module.exports = logger;
