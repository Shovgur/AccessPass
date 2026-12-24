# AccessPass

MVP электронных пропусков для жилых комплексов. Житель заранее оформляет пропуск, охрана получает Web Push, проверяет карточку и отмечает проход или отказ.

Приложение одно: кабинет жителя и кабинет УК/охраны. Роль и ЖК задаются учётной записью. Житель не может сам получить роль охраны.

## Что уже работает

- Вход по учётной записи, привязанной к ЖК и роли
- Создание, просмотр, изменение и отмена пропуска жителем
- Список на сегодня, поиск, карточка, «Пропустить» / «Отказать», история у охраны
- Статусы: активен, использован, отменён, отклонён, истёк
- Изоляция данных разных ЖК
- Журнал действий и ограниченный срок хранения персональных данных
- PWA: манифест, иконки, standalone, service worker
- Настоящий Web Push (VAPID, Push API, Notifications API) для охраны

Нативные iOS/Android-приложения пока не собираются. Платформенные функции вынесены в `apps/mobile/src/platform`, чтобы позже добавить native без переписывания бизнес-логики.

## Локальный запуск

Нужны Node.js 22+, npm и PostgreSQL 16.

```bash
# 1. База
sudo -u postgres psql -c "CREATE USER accesspass WITH PASSWORD 'accesspass_dev' CREATEDB;"
sudo -u postgres psql -c "CREATE DATABASE accesspass OWNER accesspass;"
sudo -u postgres psql -c "CREATE DATABASE accesspass_test OWNER accesspass;"

# 2. Переменные
cp .env.example apps/api/.env
# при необходимости поправьте DATABASE_URL

# 3. Ключи Web Push
npx web-push generate-vapid-keys
# вставьте ключи в apps/api/.env

# 4. Зависимости, схема, демо-данные
npm install
npm run db:generate --workspace=apps/api
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
npm run db:seed

# 5. API и веб-приложение
npm run dev:api
npm run dev:web
```

Веб-приложение: `http://127.0.0.1:4311`  
API: `http://127.0.0.1:4310`

### Демо-аккаунты тестового ЖК «Северный двор»

| Роль | Email | Пароль |
| --- | --- | --- |
| Житель | `resident@severny.demo` | `DemoPass123!` |
| Охрана | `security@severny.demo` | `DemoPass123!` |

Для проверки изоляции есть второй ЖК «Южный парк»: `resident@yuzhny.demo` и `security@yuzhny.demo` с тем же паролем.

Пароли задаются переменными `DEMO_RESIDENT_PASSWORD` и `DEMO_SECURITY_PASSWORD`. Не используйте демо-пароли в пилоте.

## Выдача учёток для пилота

```bash
npm run issue-account -- --complex-name "ЖК Пример" --complex-address "Город, улица, дом"
npm run issue-account -- --email resident@example.com --password '********' --name "Имя Жителя" --role RESIDENT --complex-name "ЖК Пример" --apartment 12
npm run issue-account -- --email guard@example.com --password '********' --name "Имя Охранника" --role SECURITY --complex-name "ЖК Пример"
```

Самостоятельной регистрации нет.

## Проверка

```bash
npm test
```

Автотесты покрывают правила статусов, форму пропуска и API: создание, допуск, повторное использование, отмена, истечение срока и изоляция ЖК.

Реальные push на физических телефонах проверяются отдельно после размещения по HTTPS:

1. Откройте PWA охраны по HTTPS и войдите.
2. Нажмите «Включить уведомления».
3. На iPhone сначала добавьте сайт на экран «Домой» (iOS 16.4+).
4. Закройте приложение, создайте пропуск жителем с другого устройства.
5. Нажмите уведомление: должна открыться карточка пропуска после проверки сессии.

Отправленный push не означает, что охрана его прочитала. Временные ошибки доставки повторяются без дублирования события.

## Показ PWA на Vercel без сервера

Пока нет API и базы, можно выложить демо-режим. Данные живут только в браузере этого телефона или компьютера. Сценарий «житель создал — охрана увидела» работает внутри одного браузера: выйти и войти под другой ролью. Настоящие push в этом режиме не отправляются.

1. Импортируйте репозиторий `Shovgur/AccessPass` в Vercel.
2. Framework: Other.
3. Build Command: `npm run build:pwa`
4. Output Directory: `apps/mobile/dist`
5. Environment Variable: `EXPO_PUBLIC_DEMO_MODE=1`
6. Deploy.

После публикации откройте HTTPS-ссылку Vercel. На iPhone: Safari → Поделиться → На экран «Домой».

Когда появится сервер, выключите `EXPO_PUBLIC_DEMO_MODE` и задайте `EXPO_PUBLIC_API_URL`.

## Размещение

Backend и PostgreSQL должны работать на сервере, а не на компьютере разработчика. Для production Web Push нужен HTTPS.

Подготовлены:

- `Dockerfile` и `docker-compose.yml` для API и БД
- статическая сборка PWA: `npm run build:web --workspace=apps/mobile`
- GitHub Actions: тесты на каждый push; деплой запускается только если заданы секреты `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`

Платные ресурсы, публикация и чужие серверы без согласования не используются.

После деплоя PWA обновляется через service worker: при новой версии появляется баннер «Доступна новая версия». Переустанавливать приложение на телефоне не нужно. Приватные ответы API service worker не кеширует.

## Структура

- `apps/mobile` — Expo Router, TypeScript, Expo Web / PWA
- `apps/api` — Express, Prisma, Web Push
- `packages/shared` — общие типы, Zod-схемы и правила статусов
