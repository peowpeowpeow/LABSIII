# Платформа донорства крови

Курсовой проект: Node.js + Express + PostgreSQL (Sequelize) + MongoDB (Mongoose) + Socket.IO, клиент — React (Vite).

PostgreSQL хранит учётные записи. MongoDB хранит карточки доноров, историю донаций и сообщения чата.

## Запуск в Docker (лабораторная работа 8)

Нужен только Docker Desktop. Для РБ в Settings → Docker Engine добавить зеркала:
"registry-mirrors": ["https://mirror.gcr.io", "https://dockerhub.timeweb.cloud"]

1. Скопировать `.env.example` в `.env` и заполнить POSTGRES_PASSWORD и JWT_SECRET.
2. Собрать и запустить:
   docker compose up --build
3. При необходимости зарегистрировать пользователя: POST http://localhost/auth/register
   с полями email и password (не менее 8 символов, заглавная буква и цифра).
4. Открыть http://localhost. Тестовую карточку можно добавить во вкладке «Доноры», а донацию ‒ во вкладке «Аналитика».

| Сервис | Образ | Порт |
|---|---|---|
| frontend | React + nginx:1.27-alpine (reverse-proxy на backend) | 80 |
| backend | node:22-alpine, server.js | 3000 (порт хоста задаёт `BACKEND_HOST_PORT`) |
| postgres | postgres:16-alpine, том pgdata | — |
| mongo | mongo:7, том mongodata | — |

Проверка состояния: http://localhost/health. Остановка: docker compose down
(с флагом -v удаляются и данные баз).

Если Windows не даёт Docker открыть порт 3000, добавь `BACKEND_HOST_PORT=13000` в `.env`
и выполни `docker compose up -d backend frontend`. Сайт остаётся на http://localhost,
а напрямую API доступен по http://localhost:13000.

### Обновление существующей установки

В PowerShell в корне проекта выполнить `docker compose up -d --build`. При первом
запуске backend переносит отсутствующие карточки из прежней таблицы `Donors`
и сохраняет донации уже существующих карточек MongoDB. Таблица `Donors` остаётся
в PostgreSQL, а приложение работает с карточками MongoDB. Результат переноса
показывает команда `docker compose logs backend`.

## Запуск без Docker

1. PostgreSQL: база `blood_donation`, параметры — в `config/config.json`.
2. В корне выполнить npm install. Backend создаст таблицу учётных записей при запуске.
3. В `.env` указать MONGO_URI (Atlas или mongodb://127.0.0.1:27017/blood_donation).
4. Сервер: npm run dev (http://localhost:3000).
5. Клиент: в папке client — npm install, npm run dev (http://localhost:5173).

## Ветки

lab21–lab28 — лабораторные работы 1–8.
