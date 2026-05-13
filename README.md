# Probabilist — сапёр в браузере

Кратко: одностраничное веб‑приложение на **Next.js** — классический сапёр с режимом **«День»** (общее поле по UTC), метриками (3BV, риск по границе), реплеем, достижениями, опциональным **Supabase** (вход + лидерборд) и полным **офлайн‑ядром** в браузере (`localStorage`). Бэкенд для самой игры не требуется.

**Для кого документ:** проверяющий набор / ревьюер кода / преподаватель — ниже собраны ответы на типовые вопросы без необходимости читать весь репозиторий.

---

## Для проверяющего: быстрый чеклист

1. `npm install` → `npm run dev` → открыть `http://localhost:3000` — игра должна открываться **без** `.env.local` (Supabase не обязателен).
2. `npm run build` — сборка без ошибок TypeScript и ESLint (см. `npm run lint`).
3. Сыграть партию до конца — в `localStorage` появится история; кнопки **реплей**, **экспорт JSON**, **ссылка на реплей** и **QR** (если ссылка влезает в лимиты).
4. Смена **темы** и **языка** (RU/EN) в шапке — строки интерфейса переключаются.
5. Блок **«Прогресс и достижения»** — графики, ачивки, **экспорт/импорт** полного JSON бэкапа.
6. **Supabase** — при `NEXT_PUBLIC_SUPABASE_*` и таблице `daily_leaderboard`: вход и отправка времени в «День». Опционально **`SUPABASE_SERVICE_ROLE_KEY`** + таблица **`replay_short_links`** — короткие ссылки `/r/...` на реплей.

---

## Что умеет продукт (полный перечень)

### Игровой процесс

- Три классических пресета + режим **«День»** (размеры и число мин — в таблице ниже).
- **Первый клик безопасный:** мины ставятся после первого открытия, исключая клетку первого клика и соседей (`src/lib/minesweeper.ts`).
- Флаги: ПКМ / режим флага на тач; таймер до 999 с; победа / поражение; при проигрыше показ мин.
- **Клавиатура (десктоп):** `R` — новая игра, `F` — переключение режима флага (не срабатывает, когда фокус в поле ввода).
- **Спринт 2:00** (120 с): при таймауте — автоматическое поражение; отдельные очки спринта (не пишутся в «рекорды по времени» без спринта — логика в UI и `finalizeGameSession`).
- **Режим «День»:** поле детерминировано от **UTC‑даты** и PRNG `mulberry32` (`dailySeedUtc()` + сид в `makeRngForGame("daily")`) — у всех игроков одна и та же раскладка в этот календарный день UTC.

### Метрики и «Probabilist»

- **3BV** и текущая **эффективность** (подсказка во время партии).
- **Оценка удачи первого клика** (доля открытого безопасного поля) — текстовая подсказка после размещения мин.
- **Риск‑метр по границе** — эвристика по соседним цифрам (`src/lib/riskMeter.ts`), не вероятность с поля Коралова.
- **Пост‑разбор после партии** — эвристика (`src/lib/guessHeuristic.ts`), не солвер.

### Сохранение и прогресс

- Всё основное состояние в **`localStorage`**, ключ **`nfactorial-minesweeper-v1`** (`src/lib/persistence.ts`).
- История партий: до **`MAX_GAME_HISTORY` = 25** записей.
- Статистика, лучшие времена по режимам, последняя сложность, тема, язык, настройки звука/анимаций/конфетти, напоминание PWA, онбординг, достижения, **последний реплей** (поле мин + журнал ходов).
- **Экспорт / импорт** одного JSON: `schemaVersion`, `exportedAt`, объект `state` — полный бэкап для переноса между браузерами.

### Реплей и обмен

- Просмотр последнего (или открытого по ссылке) реплея: шаг, авто, с начала, закрыть.
- Экспорт реплея в **JSON** (полная структура `ReplayRecord` в `src/lib/replay.ts`).
- **Ссылка на реплей:** query **`?r=`** или hash **`#r=`** — токен `g…` (gzip JSON) или `u…` (без сжатия), см. `src/lib/replayShare.ts`. Максимальная длина токена для генерации ссылки: **`REPLAY_SHARE_MAX_TOKEN_CHARS` = 6500**; иначе — только JSON.
- **QR** рядом с кнопкой копирования ссылки (`qrcode` → canvas); при переполнении формата QR показывается сообщение об ошибке отрисовки.
- **Короткая ссылка** `https://…/r/{id}` — при настроенном **`SUPABASE_SERVICE_ROLE_KEY`** и таблице `replay_short_links` (см. README); иначе кнопка показывает подсказку про серверный ключ.

### Лидерборд и аккаунт (опционально)

- Регистрация / вход **email + пароль** (Supabase Auth), сессия в **cookies**, обновление в **`src/middleware.ts`**, обмен кода — **`src/app/auth/callback/route.ts`**.
- Таблица **`public.daily_leaderboard`**: дата UTC, ник, секунды, **`user_id`**; вставка только у **аутентифицированного** пользователя с `user_id = auth.uid()` (RLS в SQL ниже).
- После загрузки таблицы показывается **сводка за дату**: лучшее время, **медиана** по списку (одно время на игрока после дедупликации), среднее по **топ‑3**; при неотправленной победе («черновик») — сравнение с медианой (`src/lib/leaderboardStats.ts`).
- На клиенте дедупликация лучшего времени на игрока за дату по `user_id` или нику (`src/components/DailyLeaderboard.tsx`).
- Ник в `localStorage` (`nf-daily-lb-nick`); при пустом нике из email подставляется локальная часть адреса.

### Прочее UI

- Интерфейс **RU / EN** (`src/lib/messages.ts`, выбор в шапке, хранится в состоянии).
- **Insights:** графики по истории, серия побед в «Дне», достижения, PWA‑напоминание.
- **PWA:** `manifest`, иконка, `public/sw.js`, опциональное напоминание через Periodic Background Sync (зависит от браузера).
- **Конфетти при победе** — выключено по умолчанию (`winConfetti` в настройках), библиотека `canvas-confetti`.

### Достижения

Список определений в `src/lib/achievements.ts` (`ACHIEVEMENT_DEFS`):  
`first_win`, `games_10`, `games_50`, `expert_first_win`, `intermediate_first_win`, `daily_first_win`, `daily_streak_3`, `daily_streak_7`, `daily_streak_14`, `sprint_win`, `efficiency_tight_win` — разблокировка и синхронизация при загрузке состояния.

---

## Технологии и версии (зафиксировано в `package.json`)

| Компонент | Версия / пакет |
|-----------|----------------|
| Next.js | 16.2.6 (App Router) |
| React / React DOM | 19.2.4 |
| TypeScript | ^5 |
| Tailwind CSS | ^4 |
| ESLint | ^9, `eslint-config-next` 16.2.6 |
| Supabase (опционально) | `@supabase/supabase-js` ^2.105, `@supabase/ssr` ^0.10 |
| QR | `qrcode` ^1.5 |
| Конфетти | `canvas-confetti` ^1.9 |

---

## Запуск, сборка, линт

```bash
npm install
npm run dev          # http://localhost:3000
npm run build
npm start
npm run lint         # ESLint
```

---

## Переменные окружения

Файл-образец: [`.env.example`](./.env.example).

| Переменная | Обязательно | Назначение |
|------------|-------------|------------|
| `NEXT_PUBLIC_SUPABASE_URL` | нет | URL проекта Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | нет | публичный **anon** key |
| `SUPABASE_SERVICE_ROLE_KEY` | нет | только **на сервере** (Vercel / `npm start`): `POST/GET /api/replay` и таблица `replay_short_links` для коротких ссылок `/r/[id]` |

Без этих переменных клиент Supabase не инициализируется: блок входа показывает подсказку про `.env.local`, лидерборд — заглушку с инструкцией.

**Важно:** только ключи с префиксом `NEXT_PUBLIC_` попадают в браузер. **Service role** нельзя вшивать в клиентский код или отдавать в бандл — только в переменные окружения **сервера** сборки/рантайма.

---

## Архитектура (логика vs UI)

- **Чистая логика поля** — `src/lib/minesweeper.ts` (доска, пресеты, первый клик, 3BV, PRNG «Дня»).
- **Реплей** — `src/lib/replay.ts` + применение ходов в UI.
- **Сжатие ссылки реплея** — `src/lib/replayShare.ts`.
- **Сохранение / импорт / бэкап** — `src/lib/persistence.ts`.
- **Строки RU/EN** — `src/lib/messages.ts`.
- **Главный экран** — клиентский компонент `src/components/MinesweeperGame.tsx` (состояние игры, реплей, настройки, интеграция лидерборда).
- **Корневой маршрут** — `src/app/page.tsx` рендерит игру в layout с градиентом.
- **Middleware** — при наличии env вызывает `supabase.auth.getUser()` для обновления cookie сессии (`src/middleware.ts`, matcher исключает статику по шаблону из документации Supabase для Next.js).
- **OAuth / подтверждение почты** — `GET /auth/callback`: обмен `code` на сессию, редирект на `/` или `next`, при ошибке — `/?auth=error`.
- **Короткий реплей** — `POST /api/replay` и `GET /api/replay?id=…` (`src/app/api/replay/route.ts`): запись токена `g…`/`u…` в Supabase под **service role**; страница `src/app/r/[id]/page.tsx` подставляет токен в `sessionStorage` и открывает главную (без длинного редиректа).

---

## Пресеты сложности (источник истины: `DIFFICULTY_PRESETS`)

| Режим | Строк × столбцов | Мин |
|--------|------------------|-----|
| Новичок | 9×9 | 10 |
| Любитель | 16×16 | 40 |
| Эксперт | 16×30 | 99 |
| День | 16×16 | 40 |

Подписи уровней в UI локализованы; в коде пресета остаются русские `label` для обратной совместимости — на экране используются ключи из `messages`.

---

## Данные в браузере (`localStorage`)

- **Ключ:** `nfactorial-minesweeper-v1`.
- **Содержимое:** нормализованный объект состояния (`normalizePersisted` в `persistence.ts`): тема, `locale`, статистика, последняя сложность, история (обрезка до 25), настройки (`animations`, `soundClick`, `soundWin`, `winConfetti`, `dailyReminder`), `lastReplay`, `onboardingDone`, массив достижений.
- **Бэкап:** `exportPersistedJson` / `importPersistedJson`, версия схемы бэкапа **`BACKUP_SCHEMA_VERSION` = 1**.
- Очистка данных сайта в браузере удаляет прогресс.

---

## Реплей по ссылке (кратко для ревью)

1. В память упаковывается компактный JSON‑массив (версия формата, индекс сложности, размеры, мины побитово, ходы, исход, время, опционально очки спринта).
2. Сжатие через Web API **`CompressionStream('gzip')`** при выгоде по длине; иначе сырой UTF‑8.
3. Префикс токена: **`g`** (gzip) или **`u`** (без gzip), далее **base64url**.
4. Открытие: чтение `?r=` или `#r=`, декод, валидация, панель реплея; параметр из адреса убирается (`stripReplayFromAddressBar`). Повторный разбор той же ссылки при двойном монтировании в React Strict Mode подавляется модульной переменной в `MinesweeperGame.tsx`.
5. Альтернатива: после открытия **`/r/{id}`** токен кладётся в **`sessionStorage`** (`nf-import-replay-token`), главная страница импортирует реплей тем же декодером (см. раздел про короткие ссылки и SQL ниже).

---

## Короткие ссылки на реплей (`/r/[id]`)

- Кнопка **«Короткая ссылка /r/…»** вызывает `POST /api/replay` с телом `{ "token": "<g… или u…>" }`; сервер сохраняет токен в таблице и возвращает `{ "id": "<nanoid>" }`. В буфер копируется `{origin}/r/{id}`.
- Страница **`/r/{id}`** запрашивает `GET /api/replay?id={id}`, кладёт `token` в `sessionStorage` и делает `replace` на `/` — основной клиент читает storage и открывает реплей.
- Требуется **`SUPABASE_SERVICE_ROLE_KEY`** в окружении **сервера** (локально в `.env.local` для `next dev` / `next start`, на Vercel — в Project Settings → Environment Variables). Без ключа API отвечает **501**, кнопка показывает подсказку из UI.

SQL (отдельная таблица; доступ только через service role из Route Handler, не из браузера с anon):

```sql
create table public.replay_short_links (
  id text primary key,
  payload text not null check (char_length(payload) <= 12000),
  created_at timestamptz not null default now()
);

alter table public.replay_short_links enable row level security;
-- Политики для anon/authenticated не нужны: клиент с anon key не обращается к таблице напрямую.
```

При желании добавьте политику **только service_role** или оставьте RLS без политик для ролей `anon`/`authenticated` — ключ сервиса обходит RLS.

---

## Локализация

- Языки: **`ru`** (по умолчанию), **`en`**.
- Поле `locale` в сохранённом состоянии; переключатель в шапке.
- Словарь одного объекта с общими ключами (`msg(locale)`), плюс `authErrorMessage` для ошибок Supabase Auth.

---

## Supabase: таблица, RLS, поведение клиента

Имя таблицы в коде: **`daily_leaderboard`** (PostgREST).

Клиент:

- Чтение: `select("nickname, seconds, user_id")` с фильтром `play_date` и сортировкой по `seconds`.
- Запись: `insert` с полями `play_date`, `nickname`, `seconds`, **`user_id`** — только если есть сессия (`getSession()`); иначе сообщение о необходимости входа.

SQL (минимально строгая модель для отбора):

```sql
create table public.daily_leaderboard (
  id bigint generated by default as identity primary key,
  play_date date not null,
  nickname text not null,
  seconds int not null check (seconds >= 0 and seconds < 7200),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (play_date, user_id)
);

create index daily_leaderboard_play_date_idx
  on public.daily_leaderboard (play_date desc);

alter table public.daily_leaderboard enable row level security;

create policy "daily_leaderboard_select"
  on public.daily_leaderboard for select
  to anon, authenticated
  using (true);

create policy "daily_leaderboard_insert_own"
  on public.daily_leaderboard for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "daily_leaderboard_update_own"
  on public.daily_leaderboard for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

**Auth в панели Supabase:** провайдер **Email**; в **URL Configuration** — **Site URL** и **Redirect URLs** с путём **`/auth/callback`** для локальной и продакшен‑среды.

Миграция со старой схемы без `user_id` / с открытым `anon insert` — вручную: добавить колонку, переназначить политики, удалить или исправить старые строки.

---

## PWA

- Манифест: `src/app/manifest.ts`.
- Service worker: **`public/sw.js`** (регистрация из `PwaDailyReminder`).
- Напоминание «Дня» — запрос разрешения на уведомления + Periodic Background Sync (где доступно); **нет** серверного VAPID / cron в репозитории.

---

## Безопасность и границы ответственности

- В публичный клиент попадают только **anon** ключи Supabase; защита записей в БД — **RLS** и требование **`auth.uid() = user_id`** на insert/update.
- Игра и реплей **не криптографически защищены** от подделки: доверие к лидерборду на стороне сервера ограничено валидацией в БД и осмысленными лимитами; античит на уровне «доказуемой партии» в проект не входит.
- Реплей по ссылке и QR несут **полную раскладку мин** — не публикуйте ссылки публично, если это для вас чувствительно.

---

## Ограничения и честные оговорки

- **Реплей по ссылке / QR:** ограничение длины токена и ёмкости QR; длинные партии — только JSON.
- **Пост‑разбор, риск‑метр, эвристики** — обучающий слой, не гарантия корректной вероятности.
- **Лидерборд** не проверяет «честность» времени на сервере (нет серверной симуляции партии).
- **Middleware** в Next.js 16 помечен в логах сборки как устаревающая конвенция в пользу `proxy` — на поведение Auth это сейчас не влияет; при обновлении фреймворка стоит свериться с документацией Next/Supabase.

---

## Структура репозитория (детальнее)

| Путь | Содержание |
|------|------------|
| `src/app/page.tsx` | Корневая страница с игрой |
| `src/app/layout.tsx`, `globals.css` | Корневой layout и стили |
| `src/app/manifest.ts`, `src/app/icon.tsx` | PWA и иконка |
| `src/app/auth/callback/route.ts` | OAuth / email confirm callback |
| `src/app/api/replay/route.ts` | POST/GET коротких ссылок на реплей (service role) |
| `src/app/r/[id]/page.tsx` | Импорт реплея по короткому id |
| `src/components/MinesweeperGame.tsx` | Основной UI и логика сессии |
| `src/components/InsightsPanel.tsx` | Прогресс, графики, бэкап, PWA блок |
| `src/components/DailyLeaderboard.tsx` | Лидерборд «День» |
| `src/components/SupabaseAuthBar.tsx` | Вход / регистрация |
| `src/components/ReplayShareQr.tsx` | QR для ссылки реплея |
| `src/lib/minesweeper.ts` | Ядро игры и пресеты |
| `src/lib/replay.ts`, `replayShare.ts` | Реплей и шаринг |
| `src/lib/leaderboardStats.ts` | Медиана / топ‑3 для лидерборда |
| `src/lib/persistence.ts` | localStorage, импорт/экспорт |
| `src/lib/messages.ts` | i18n |
| `src/lib/achievements.ts` | Достижения |
| `src/lib/supabase/*` | Клиент и конфиг |
| `src/middleware.ts` | Сессия Supabase в cookies |
| `public/sw.js` | Service worker |

---

## Идеи на следующий шаг (вне текущего объёма)

- «AI‑тренер» / подсказки по безопасным ходам.
- Серверная проверка / короткие ID реплеев в БД.
- Stripe / «Pro» и т.п. для монетизации.

---

## Лицензия

MIT (рекомендуется добавить в корень файл `LICENSE` с полным текстом).
