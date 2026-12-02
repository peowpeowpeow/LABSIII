require('dotenv').config({ path: './blood_donation.env' });
require('dotenv').config();
const { sequelize, User } = require('../models');

async function main() {
    const email = process.argv[2];
    if (!email) throw new Error('Укажите email существующего пользователя');
    await sequelize.authenticate();
    const user = await User.findOne({ where: { email } });
    if (!user) throw new Error('Пользователь не найден');
    await user.update({ role: 'admin' });
    console.log(`Роль администратора назначена пользователю ${email}`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; })
    .finally(() => sequelize.close());
