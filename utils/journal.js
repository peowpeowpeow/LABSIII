const fs = require('node:fs');
const path = require('node:path');
const { fromFsError } = require('./appError');

function append(folder, line) {
  const dir = path.join(__dirname, '..', folder);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'requests.log');
  if (fs.existsSync(file) && !fs.lstatSync(file).isFile()) {
    throw Object.assign(new Error(), { code: 'EISDIR' });
  }
  fs.appendFileSync(file, line + '\n', 'utf8');
}

// Сбой журнала не должен отменять запись донора.
function write(line) {
  try {
    append('logs', line);
    return null;
  } catch (error) {
    console.error(fromFsError(error, 'журнала', 'logs/requests.log').message);
    const reason = error.code === 'EISDIR' ? 'Путь журнала занят папкой.' :
      'Не удалось открыть журнал для записи.';
    try {
      append('recovery', line);
      return reason + ' Используется резервный журнал.';
    } catch (backupError) {
      console.error('[Журнал]', backupError.code, line);
      return reason + ' События выводятся в консоль сервера.';
    }
  }
}

module.exports = { write };
