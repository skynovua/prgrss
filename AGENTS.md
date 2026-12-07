# Workout Tracker — Project Instructions

Цей файл описує архітектуру, стек, структуру БД та правила розробки проєкту.
Агент повинен дотримуватись цих інструкцій при будь-яких змінах у коді.

---

## Стек

| Шар           | Технологія                                                     |
| ------------- | -------------------------------------------------------------- |
| Frontend      | Vite + React (SPA)                                             |
| UI Components | shadcn/ui (`@base-ui/react` + Tailwind CSS v4)                 |
| Styling       | Tailwind CSS                                                   |
| Language      | TypeScript (strict mode)                                       |
| Backend       | Supabase (Auth, PostgreSQL, Edge Functions, Realtime, Storage) |
| PWA           | vite-plugin-pwa + manifest/icons/splash assets                 |
| Charts        | Recharts                                                       |
| Deployment    | Vercel (Vite SPA), Supabase Edge Functions                     |
| Package Mgr   | pnpm (`pnpm run ci`, `pnpm test`, `pnpm db:types`)             |
| Linting       | ESLint + Prettier (автоформатування)                           |
| Language      | Українська (інтерфейс та коментарі)                            |

---

## Автентифікація

Використовується **Supabase Auth** з двома провайдерами:

- Google OAuth (`provider: 'google'`)
- Sign in with Apple (`provider: 'apple'`)

Логіка auth живе в `src/shared/auth/auth.tsx`. Це Vite SPA: сесія читається Supabase client-ом з browser storage, а захист маршрутів виконується в `src/app/router.tsx` через TanStack Router `beforeLoad`.

```ts
// Приклад виклику
const { error } = await supabase.auth.signInWithOAuth({ provider: "google" });
```

---

## Структура проєкту

```
/src
  /app              — app shell, providers, router, global styles
  /pages            — route-level FSD page slices
    /login
    /auth-callback
    /dashboard
    /calendar
    /workout-new
    /workout-detail
    /workout-edit
    /exercises
    /exercise-new
    /programs
    /progress
    /progress-exercise
    /achievements
    /settings
    /install

  /entities         — reusable domain slices
    /workout        — workout model, API, reusable workout UI
    /exercise       — exercise API/hooks/library UI, anatomy map
    /progress       — stats API/hooks/charts
    /profile        — profile API/hooks/settings UI
    /achievement    — achievements API/hooks

  /shared           — infrastructure without feature workflows
    /ui             — базові UI-компоненти
    /api            — Supabase client, query-timeout (з AbortSignal)
    /db             — generated DB types
    /auth           — auth provider/session helpers
    /config         — довідникові підписи
    /theme          — theme provider
    /lib            — утиліти

  /features         — reusable user actions, only when extracted
    /program        — шаблони тренувань (API, модель, старт/оновлення)
  /widgets          — reusable page blocks, only when extracted

/supabase
  /functions        — Edge Functions
  /migrations       — SQL міграції

/public
  /icons            — PWA іконки
  /splash           — splash screens

```

---

## Схема бази даних

Row Level Security (RLS) увімкнений на всіх таблицях. Кожен користувач бачить тільки свої дані (`auth.uid() = user_id`).

### `users`

Розширює `auth.users`. Зберігається через тригер при реєстрації.

```sql
id          uuid PRIMARY KEY REFERENCES auth.users
name        text
avatar_url  text
created_at  timestamptz DEFAULT now()
```

### `programs`

Шаблон тренувального циклу (наприклад, "12-week Upper/Lower").

```sql
id          uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id     uuid REFERENCES users NOT NULL
name        text NOT NULL
description text
is_template      boolean DEFAULT false
workout_template jsonb NOT NULL DEFAULT '[]'::jsonb
created_at       timestamptz DEFAULT now()
```

### `workouts`

Одне тренування (сесія).

```sql
id          uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id     uuid REFERENCES users NOT NULL
program_id  uuid REFERENCES programs
name        text
started_at  timestamptz
finished_at timestamptz
notes       text
created_at  timestamptz DEFAULT now()
```

### `exercises`

Глобальна бібліотека вправ (і користувацькі).

```sql
id           uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id      uuid REFERENCES users  -- null = системна вправа
name         text NOT NULL
muscle_group text   -- 'chest', 'back', 'legs', 'shoulders', 'arms', 'core'
equipment    text   -- 'barbell', 'dumbbell', 'machine', 'bodyweight', 'cable'
is_custom    boolean DEFAULT false
```

### `sets`

Кожен підхід у тренуванні. Це найважливіша таблиця для аналітики.

```sql
id          uuid PRIMARY KEY DEFAULT gen_random_uuid()
workout_id  uuid REFERENCES workouts NOT NULL
exercise_id uuid REFERENCES exercises NOT NULL
set_number  int NOT NULL
reps        int
weight      numeric(6,2)  -- кг
rpe         numeric(3,1)  -- 6.0–10.0
duration_s  int           -- для вправ на час
notes       text
created_at  timestamptz DEFAULT now()
```

### `body_measurements`

Антропометрія (вага тіла, обхвати).

```sql
id          uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id     uuid REFERENCES users NOT NULL
measured_at date NOT NULL
body_weight numeric(5,2)
body_fat    numeric(4,1)
chest       numeric(5,1)
waist       numeric(5,1)
hips        numeric(5,1)
arms        numeric(5,1)
legs        numeric(5,1)
```

### `anatomical_muscles` та `exercise_muscles`

Анатомічний довідник м’язів та профілі залучення (`activation_score` 1–10) для системних і власних вправ.

### `achievement_families`, `achievement_definitions`, `user_achievement_states`

Серверна конфігурація досягнень (сімейства, рівні `bronze`/`silver`/`gold`, цілі) та стан відкритих/переглянутих нагород користувача.

## 1RM та прогресія

Обрахунок 1RM (Epley formula, `src/entities/workout/model/metrics.ts`):

```ts
export function calc1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}
```

Для кожного тренування показувати:

- Порівняння з попереднім (`weight_diff`, `volume_diff`)
- Best set за сесію
- Графік 1RM по часу

---

## Правила розробки

**Компоненти**

- Це Vite SPA — всі компоненти клієнтські
- Supabase запити через `createClient` з `@supabase/supabase-js`
- Роутинг — TanStack Router конфіг у `src/app/router.tsx`
- Архітектура — Feature-Sliced Design v2.1: імпорти йдуть тільки вниз (`app → pages → widgets → features → entities → shared`)
- Імпорти використовують alias `@/*`, який вказує на `src/*`

**Типи**

- Генерувати типи БД командою: `pnpm db:types`
- Не писати типи вручну — тільки з генератора

**Стилі**

- Тільки Tailwind utility classes, без кастомного CSS
- Темна тема підтримується через `dark:` префікс
- Мобайл-фьорст: спочатку мобільний layout, потім `md:` / `lg:`

**Запити до БД**

- Всі запити через Supabase JS client (`@supabase/supabase-js`)
- Складні аналітичні запити виносити в SQL Views або RPC функції
- Не робити N+1 — використовувати join через Supabase `.select('*, sets(*)')`

**PWA**

- PWA конфіг живе у `vite.config.ts` через `vite-plugin-pwa`
- Іконки зберігаються в `public/icons`
- Splash screens зберігаються в `public/splash` і підключаються в `index.html`
- Не повертати Dexie/offline-first чергу без окремого рішення

## Змінні середовища

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=

# Тільки на сервері
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

---

## Roadmap

### MVP (Phase 1)

- [x] Auth (Google) — PKCE flow, захищені роути, сесія через Supabase
- [ ] Auth (Apple) — не реалізовано
- [x] Workout logger — створення тренування через Supabase RPC
- [x] Exercise library — 60+ вправ (UA), пошук, фільтри, кастомні вправи
- [x] Базова статистика (обсяг, підходи) — dashboard з тижневою статистикою
- [x] PWA install — manifest, custom icons, splash screens

### Phase 2

- [x] Шаблони програм — CRUD шаблонів (`workout_template` jsonb), старт із шаблону, безпечне оновлення (`update_program_template_if_unchanged`)
- [x] Графіки прогресії та 1RM — Recharts, Epley formula, 4 періоди фільтрації
- [ ] Антропометрія (вага, обхвати) — DB таблиця є, UI не реалізовано
- [x] Таймер відпочинку між підходами — діалог, пресети, вібрація, auto-toggle

### Додатково реалізовано (поза початковим roadmap)

- [x] Workout details + editing (без часового обмеження; 24h вікно прибрано в міграції `00038`)
- [x] Dashboard — привітання, аватар, тижневий календар, стрік, швидкий доступ до шаблонів
- [x] Calendar — місячний і тижневий перегляд тренувань із локальними датами
- [x] Achievements — серверна оцінка нагород, треки рівнів, інтерактивний перегляд
- [x] Profile settings — ім'я, аватар (Supabase Storage), auto-rest timer toggle, тема, видалення акаунта (Edge Function)
- [x] Anatomy map — інтерактивна SVG-мапа м’язів для вправ, тренувань і шаблонів

### Phase 3

- [ ] Фото прогресу (Supabase Storage)
- [ ] Експорт (CSV, PDF)
- [ ] Apple Health / Google Fit sync
- [ ] AI-рекомендації (зміна навантаження, deload)

---

## Ідеї для майбутніх фіч

### Покращення UX тренувань

- [ ] Суперсети / гігантські сети — групування вправ у суперсет
- [ ] Копіювання минулого тренування — "Повторити тренування" одним тапом
- [ ] Нотатки до вправи — як себе почував, болі, техніка
- [ ] Drag & drop порядок вправ у логері
- [ ] Warm-up sets — окрема мітка для розминкових підходів (не рахуються в обсяг)

### Аналітика / прогрес

- [ ] Personal Records (PRs) — автоматичне відстеження рекордів (макс вага, макс об'єм, макс reps) з бейджами
- [ ] Streak counter — серія тренувань без пропусків
- [ ] Weekly/monthly звіти — автосаммарі: "Цього тижня +12% об'єм на спину"
- [ ] Heatmap тренувань — GitHub-style календар активності
- [ ] Порівняння періодів — "цей місяць vs минулий"

### Соціальне

- [ ] Шерінг тренування — генерація картинки-саммарі для stories
- [ ] Публічний профіль — опціонально показувати статистику

### Зручності

- [ ] Plate calculator — скільки блінів вішати на штангу
- [ ] Unit toggle — кг ↔ lbs перемикач
- [ ] Темна/світла тема toggle
- [ ] Швидкий старт — "Почати як минулого разу" на dashboard
- [ ] Таймер тренування — загальна тривалість на екрані

### Геміфікація

- [ ] Ачівки/бейджі — "100 тренувань", "Перший PR", "Тижневий streak x4"
- [ ] Рівні — прогрес-бар на основі загального об'єму
