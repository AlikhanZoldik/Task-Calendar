# 📅 Task Calendar — Планировщик задач с календарём

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Django](https://img.shields.io/badge/Django-5-092E20?logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/Django_REST_Framework-3.15-red)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![Celery](https://img.shields.io/badge/Celery-5-37814A?logo=celery&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)

Веб-приложение для управления задачами и личным расписанием. Позволяет планировать дела на интерактивной календарной сетке, переносить события перетаскиванием, разделять задачи по категориям и получать фоновые напоминания.

---

## ✨ Возможности

- **Интерактивный календарь (FullCalendar):** переключение между режимами месяца, недели и дня.
- **Drag & Drop и изменение длительности:** перенос задач на другое время или дату прямо в сетке календаря.
- **Категории и статусы:** цветовая маркировка (*Работа*, *Учёба*, *Личное*, *Важное*) и отметка выполнения.
- **Авторизация по JWT:** регистрация, вход в систему и автоматическое обновление `access`-токена через `refresh`-токен.
- **Фоновые напоминания:** периодическая проверка предстоящих дедлайнов через **Celery Beat + Worker** и брокер **Redis**.

---

## 🛠 Технологический стек

### Frontend
- **React + TypeScript + Vite** — клиентское приложение и сборка
- **FullCalendar** — сетка расписания и управление событиями
- **Tailwind CSS** — адаптивная стилизация интерфейса

### Backend
- **Django + Django REST Framework** — REST API и бизнес-логика
- **SimpleJWT** — аутентификация пользователей по JWT-токенам
- **PostgreSQL** — реляционная база данных
- **Celery + Redis** — очередь фоновых задач и планировщик напоминаний

---

## 📁 Структура проекта

```text
task_calendar/
├── backend/
│   ├── config/          # Настройки Django, маршруты и конфигурация Celery
│   ├── tasks/           # Модели, сериализаторы, API-представления и Celery-задачи
│   ├── manage.py
│   └── .env             # Переменные окружения (не отслеживается в Git)
├── frontend/
│   ├── src/
│   │   ├── components/  # Компоненты авторизации и модального окна задач
│   │   ├── api.ts       # HTTP-клиент с автообновлением JWT
│   │   ├── types.ts     # TypeScript-интерфейсы
│   │   └── App.tsx      # Главный экран с FullCalendar
│   └── package.json
└── README.md
```

---

## 🚀 Установка и запуск

### 1. Предварительные требования
Убедитесь, что у вас установлены и запущены:
- **Python 3.12+**
- **Node.js 20+**
- **PostgreSQL** (создайте пустую базу данных `task_calendar_db`)
- **Redis** (локально или через Docker: `docker run -d -p 6379:6379 redis:alpine`)

### 2. Настройка Backend

```bash
cd backend
python -m venv venv

# Активация виртуального окружения (Windows):
venv\Scripts\activate
# Для Linux/macOS:
# source venv/bin/activate

pip install django djangorestframework djangorestframework-simplejwt psycopg[binary] django-cors-headers celery redis python-dotenv
```

Создайте файл `backend/.env` со следующим содержимым:

```env
SECRET_KEY=your-secret-key
DEBUG=True
DB_NAME=task_calendar_db
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432
REDIS_URL=redis://localhost:6379/0
```

Примените миграции и запустите сервер Django:

```bash
python manage.py makemigrations
python manage.py migrate
python manage.py runserver
```

### 3. Запуск Celery (напоминания)

В двух отдельных терминалах из папки `backend` с активированным `venv`:

```bash
# Терминал 2 — Worker (для Windows необходим флаг --pool=solo):
celery -A config worker -l info --pool=solo

# Терминал 3 — Beat (проверка напоминаний каждую минуту):
celery -A config beat -l info
```

### 4. Настройка и запуск Frontend

В отдельном терминале перейдите в папку `frontend`:

```bash
cd frontend
npm install
npm run dev
```

Приложение откроется по адресу **`http://localhost:5173`**.

---

## 🔌 Основные эндпоинты API

| Метод | Эндпоинт | Описание |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register/` | Регистрация нового пользователя |
| `POST` | `/api/auth/login/` | Получение пары JWT-токенов (`access` и `refresh`) |
| `POST` | `/api/auth/refresh/` | Обновление `access`-токена |
| `GET` | `/api/tasks/` | Получение списка задач текущего пользователя |
| `POST` | `/api/tasks/` | Создание новой задачи |
| `PATCH` | `/api/tasks/{id}/` | Обновление задачи (время, статус, категория, напоминание) |
| `DELETE` | `/api/tasks/{id}/` | Удаление задачи |