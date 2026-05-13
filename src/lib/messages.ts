import type { AppLocale } from "@/lib/persistence";

const ru = {
  langRu: "RU",
  langEn: "EN",
  theme: "Тема",
  themeDark: "Тёмная",
  themeLight: "Светлая",
  themeSystem: "Как в системе",
  onOffOn: "вкл",
  onOffOff: "выкл",
  title: "Сапёр для тренировки решений",
  subtitle:
    "Классические правила, три уровня и ежедневное поле — одинаковое для всех игроков в этот UTC‑день. Статистика, история партий и настройки хранятся в браузере.",
  diffBeginner: "Новичок",
  diffIntermediate: "Любитель",
  diffExpert: "Эксперт",
  diffDaily: "День",
  sprint200: "Спринт 2:00",
  newGameAria: "Новая игра",
  sprintNote:
    "очки спринта не меняют рекорды по времени в блоке «Рекорды» — туда попадают только партии без лимита 2:00.",
  sprintLabel: "Спринт:",
  keysDesktop: "Клавиши (десктоп):",
  keysNewGame: "— новая игра,",
  keysFlag: "— режим флага.",
  session3bvTitle: "Партия: 3BV и «удача» первого клика",
  session3bvLine1:
    "(теоретический минимум открытий без хорда). С первого клика открыто",
  session3bvSafe: "безопасных клеток.",
  sessionEff: "Текущая эффективность:",
  sessionEffRatio: "(3BV / число открытий).",
  riskTitle: "Риск‑метр (граница поля)",
  riskHint:
    "Грубая оценка по подсказкам соседних цифр — ориентир Probabilist, не точная вероятность.",
  riskApprox: "средний риск открытия на границе",
  flagModeOn: "Режим флага ✓",
  flagModeOff: "Режим флага (тач)",
  copyOk: "Скопировано ✓",
  copyErr: "Не удалось скопировать",
  copy: "Скопировать результат",
  replayShow: "Показать реплей",
  replayExport: "Экспорт JSON",
  win: "Победа!",
  lose: "Мина!",
  postGameTitle: "Разбор после партии",
  replayUnavailableTitle: "Реплей пока недоступен",
  replayUnavailableBody:
    "Доиграйте любую партию до конца — сохранится последняя сетка мин и журнал ходов. Тогда появятся кнопки «Показать реплей» и «Экспорт JSON».",
  replayPanelTitle: "Реплей последней партии",
  replayMove: "Ход",
  replayStep: "Шаг",
  replayAuto: "Авто",
  replayPause: "Пауза",
  replayReset: "С начала",
  replayClose: "Закрыть",
  replayShareLink: "Ссылка на реплей",
  replayShareCopied: "Ссылка скопирована в буфер.",
  replayShareErr: "Не удалось скопировать ссылку.",
  replayShareTooLong:
    "Реплей слишком большой для короткой ссылки — используйте «Экспорт JSON».",
  replayShareBad: "Ссылка повреждена или устарела.",
  replayViewingShared:
    "Реплей открыт по ссылке (не из сохранения в этом браузере). Новая игра сбросит просмотр.",
  replayQrHint:
    "Отсканируйте с телефона — откроется тот же реплей.",
  replayQrTooLong:
    "Ссылка слишком длинная для QR — экспортируйте JSON.",
  replayQrAria: "QR-код ссылки на реплей",
  replayShortLink: "Короткая ссылка /r/…",
  replayShortCopied: "Короткая ссылка скопирована в буфер.",
  replayShortErr: "Не удалось создать короткую ссылку.",
  replayShortNeedKey:
    "Короткие ссылки: в .env на сервере нужен SUPABASE_SERVICE_ROLE_KEY и таблица replay_short_links (см. README).",
  replayShortLoading: "Загрузка реплея…",
  replayShortNotFound: "Короткая ссылка не найдена или устарела.",
  settings: "Настройки",
  settingsAnim: "Анимации:",
  settingsClick: "Звук клика:",
  settingsWin: "Звук победы:",
  settingsConfetti: "Конфетти при победе:",
  statsTitle: "Статистика",
  statsPlayed: "Сыграно:",
  statsWon: "Побед:",
  howTitle: "Как играть",
  howLmb: "ЛКМ — открыть клетку",
  howRmb: "ПКМ — флаг",
  howFirst: "Первый ход всегда безопасный",
  howDaily: "«День» — одно поле на дату (UTC) для всех",
  historyTitle: "История партий (localStorage, до",
  historyEmpty: "Завершите партию — она появится здесь.",
  thWhen: "Когда",
  thMode: "Режим",
  thOutcome: "Исход",
  thTime: "Время",
  th3bv: "3BV",
  thFirst: "1-й клик %",
  thSprint: "Спринт",
  thScore: "Очки",
  thDailyUtc: "День UTC",
  outcomeWin: "победа",
  outcomeLoss: "поражение",
  sprintYes: "да",
  dash: "—",
  bestLinePrefix: "Рекорды:",
  sprintScoreSuffix: "Спринт:",
  sprintInline: " · Спринт:",
  backupSectionTitle: "Бэкап прогресса",
  firstOpenVery:
    "Очень удачный первый клик: сразу открылась большая доля безопасных клеток.",
  firstOpenMid:
    "Нормальный старт: открылась средняя доля поля.",
  firstOpenTight:
    "Плотный старт — с первого клика мало пустоты; дальше важнее логика и флаги.",
  backupExport: "Экспорт прогресса (JSON)",
  backupImport: "Импорт из файла",
  backupHint:
    "Полный бэкап localStorage игры. Импорт перезапишет текущие данные в этом браузере.",
  backupSuccess: "Импорт выполнен. Страница будет перезагружена.",
  backupInvalid: "Неверный формат файла.",
  backupReadErr: "Не удалось прочитать файл.",
  insightsTitle: "Прогресс и достижения",
  insightsHint: "Считается из истории в этом браузере (до 25 последних партий).",
  insightsAll: "Все режимы",
  insightsWinRate: "доля побед ·",
  insightsStreak: "Серия побед в «День» (UTC, подряд):",
  insightsByMode: "По режимам (история)",
  insightsWinsPart: "% побед ·",
  insightsGames: "партий",
  insightsAvg3bv: "Сред. 3BV (победы):",
  insightsAvgTime: "среднее время (победы):",
  insightsTimeChart: "Время последних партий (сек)",
  insightsNoData: "Пока нет данных.",
  insightsChronoHint: "Слева старые, справа новые (из журнала).",
  insightsAchievements: "Достижения",
  pwaTitle: "Напоминание о «Дне»",
  pwaBody:
    "PWA: service worker и уведомления. Браузер может показать напоминание примерно раз в сутки (Periodic Background Sync). Рассылка с сервера (VAPID + cron) в проект не входит.",
  pwaEnable: "Включить напоминание",
  pwaDisable: "Выключить",
  pwaOffMsg: "Напоминание выключено.",
  pwaNoSw: "Service Worker не поддерживается в этом браузере.",
  pwaNoNotif: "Уведомления недоступны.",
  pwaDenied: "Разрешите уведомления, чтобы напоминание сработало.",
  pwaNoPeriodic:
    "Periodic Background Sync недоступен (часто нужен Chrome на Android или установленное PWA; на десктопе может быть отключено).",
  pwaScheduled:
    "Напоминание запланировано (до раз в сутки). Для надёжности добавьте сайт на главный экран.",
  pwaErrOn: "Не удалось включить напоминание",
  pwaErrOff: "Не удалось выключить",
  lbTitle: "Лидерборд «День» (UTC",
  lbHint:
    "Ник и время; при входе в аккаунт Supabase ник можно взять из email (если поле пустое). Отправка результата только для вошедших пользователей (user_id). В таблице — лучшее время на игрока за дату.",
  lbRefresh: "Обновить",
  lbNick: "Ник (2–24 символа)",
  lbNickPh: "Например, Mustafa",
  lbSubmit: "Отправить победу",
  lbEmpty: "Пока нет записей на эту дату.",
  lbLoading: "Загрузка…",
  lbRank: "#",
  lbName: "Ник",
  lbSeconds: "Время",
  lbNeedLogin: "Войдите в аккаунт, чтобы отправить время в таблицу.",
  lbCfgTitle: "Лидерборд «День» (Supabase)",
  lbCfgBody:
    "Чтобы таблица заработала, задайте в .env.local переменные NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY и создайте таблицу по инструкции в README.",
  lbErrNick: "Ник — от 2 до 24 символов",
  lbErrTime: "Некорректное время",
  lbErrCfg: "Supabase не настроен",
  lbErrLoad: "Не удалось загрузить таблицу",
  lbErrWrite: "Ошибка записи",
  lbOk: "Результат отправлен",
  lbStatsTitle:
    "Сводка за эту дату (одно лучшее время на игрока в таблице ниже)",
  lbBestShort: "Лучшее",
  lbMedianShort: "Медиана",
  lbTop3Short: "Топ‑3 в ср.",
  lbPendingVsMedian: "Черновик для отправки: {sec} с — {detail}",
  lbVsMedianFaster: "быстрее медианы на {d} с",
  lbVsMedianSlower: "медленнее медианы на {d} с",
  lbVsMedianEqual: "совпадает с медианой",
  authWelcome: "Probabilist",
  authTitle: "Вход в аккаунт",
  authTabIn: "Вход",
  authTabReg: "Регистрация",
  authEmail: "Email",
  authPass: "Пароль",
  authPassPh: "Не короче 6 символов",
  authEmailPh: "you@example.com",
  authSubmitIn: "Войти",
  authSubmitReg: "Создать аккаунт",
  authBusy: "Подождите…",
  authLogged: "Вошли:",
  authAccount: "Аккаунт",
  authOut: "Выйти",
  authCheck: "Проверка сессии…",
  authCfg:
    "Вход через Supabase: задайте NEXT_PUBLIC_SUPABASE_* в .env.local",
  authErrShort: "Укажите email и пароль не короче 6 символов.",
  authErrCfg: "Supabase не настроен",
  authOkReg: "Аккаунт создан, вы вошли.",
  authOkMail:
    "На почту отправлена ссылка для подтверждения — после перехода по ней сессия откроется здесь.",
  authOkIn: "Вход выполнен.",
  authErrUrl: "Не удалось завершить вход (ссылка или срок действия).",
  authErrOut: "Не удалось выйти",
  authErrGeneric: "Ошибка авторизации",
  obWelcome: "Добро пожаловать",
  obIntro: "Коротко о том, что здесь есть:",
  ob1:
    "Классический сапёр: безопасный первый ход, уровни сложности и режим «День» — одно поле на календарный UTC‑день для всех.",
  ob2:
    "Метрики и реплей: 3BV, риск по границе поля, запись ходов — чтобы разбирать партии и делиться результатом.",
  ob3:
    "Всё в браузере: тема, статистика и история в localStorage — после загрузки страницы можно играть без сервера.",
  obStart: "Начать",
} as const;

const en: { [K in keyof typeof ru]: string } = {
  langRu: "RU",
  langEn: "EN",
  theme: "Theme",
  themeDark: "Dark",
  themeLight: "Light",
  themeSystem: "System",
  onOffOn: "on",
  onOffOff: "off",
  title: "Minesweeper for decision practice",
  subtitle:
    "Classic rules, three levels, and a daily board — the same field for everyone on each UTC calendar day. Stats, history, and settings stay in your browser.",
  diffBeginner: "Beginner",
  diffIntermediate: "Intermediate",
  diffExpert: "Expert",
  diffDaily: "Daily",
  sprint200: "Sprint 2:00",
  newGameAria: "New game",
  sprintNote:
    "sprint score does not change best-time records — only non-sprint games count there.",
  sprintLabel: "Sprint:",
  keysDesktop: "Keyboard (desktop):",
  keysNewGame: "— new game,",
  keysFlag: "— flag mode.",
  session3bvTitle: "Session: 3BV and first-click luck",
  session3bvLine1:
    "(theoretical minimum openings without chord). After the first click,",
  session3bvSafe: "of safe cells are open.",
  sessionEff: "Current efficiency:",
  sessionEffRatio: "(3BV / number of openings).",
  riskTitle: "Risk meter (frontier)",
  riskHint:
    "Rough estimate from neighbor clues — a Probabilist guide, not exact probability.",
  riskApprox: "avg. open risk on the frontier",
  flagModeOn: "Flag mode ✓",
  flagModeOff: "Flag mode (touch)",
  copyOk: "Copied ✓",
  copyErr: "Copy failed",
  copy: "Copy result",
  replayShow: "Show replay",
  replayExport: "Export JSON",
  win: "You win!",
  lose: "Mine!",
  postGameTitle: "Post-game note",
  replayUnavailableTitle: "Replay not available yet",
  replayUnavailableBody:
    "Finish a game to save the last mine layout and move log. Then “Show replay” and “Export JSON” will appear.",
  replayPanelTitle: "Replay — last game",
  replayMove: "Move",
  replayStep: "Step",
  replayAuto: "Auto",
  replayPause: "Pause",
  replayReset: "From start",
  replayClose: "Close",
  replayShareLink: "Copy replay link",
  replayShareCopied: "Link copied to clipboard.",
  replayShareErr: "Could not copy the link.",
  replayShareTooLong:
    "Replay is too large for a short link — use “Export JSON”.",
  replayShareBad: "Invalid or corrupted replay link.",
  replayViewingShared:
    "Replay opened from a link (not from this browser’s save). A new game clears this view.",
  replayQrHint: "Scan from your phone — same replay opens here.",
  replayQrTooLong: "Link is too long for a QR code — export JSON instead.",
  replayQrAria: "QR code for replay link",
  replayShortLink: "Short link /r/…",
  replayShortCopied: "Short link copied to clipboard.",
  replayShortErr: "Could not create short link.",
  replayShortNeedKey:
    "Short links need SUPABASE_SERVICE_ROLE_KEY on the server and table replay_short_links (see README).",
  replayShortLoading: "Loading replay…",
  replayShortNotFound: "Short link not found or expired.",
  settings: "Settings",
  settingsAnim: "Animations:",
  settingsClick: "Click sound:",
  settingsWin: "Win sound:",
  settingsConfetti: "Win confetti:",
  statsTitle: "Statistics",
  statsPlayed: "Played:",
  statsWon: "Wins:",
  howTitle: "How to play",
  howLmb: "Left click — reveal",
  howRmb: "Right click — flag",
  howFirst: "First click is always safe",
  howDaily: "“Daily” — one board per UTC date for everyone",
  historyTitle: "Game history (localStorage, up to",
  historyEmpty: "Finish a game to see it here.",
  thWhen: "When",
  thMode: "Mode",
  thOutcome: "Outcome",
  thTime: "Time",
  th3bv: "3BV",
  thFirst: "1st click %",
  thSprint: "Sprint",
  thScore: "Score",
  thDailyUtc: "Daily UTC",
  outcomeWin: "win",
  outcomeLoss: "loss",
  sprintYes: "yes",
  dash: "—",
  bestLinePrefix: "Best times:",
  sprintScoreSuffix: "Sprint:",
  sprintInline: " · Sprint:",
  backupSectionTitle: "Progress backup",
  firstOpenVery:
    "Very lucky first click: a large share of safe cells opened at once.",
  firstOpenMid: "Normal start: a medium share of the field opened.",
  firstOpenTight:
    "Tight start — little empty space from the first click; logic and flags matter more.",
  backupExport: "Export progress (JSON)",
  backupImport: "Import from file",
  backupHint:
    "Full game backup in localStorage. Import overwrites data in this browser.",
  backupSuccess: "Import done. Reloading the page.",
  backupInvalid: "Invalid file format.",
  backupReadErr: "Could not read the file.",
  insightsTitle: "Progress & achievements",
  insightsHint: "Based on history in this browser (last 25 games).",
  insightsAll: "All modes",
  insightsWinRate: "win rate ·",
  insightsStreak: "Daily win streak (UTC, consecutive):",
  insightsByMode: "By mode (history)",
  insightsWinsPart: "% wins ·",
  insightsGames: "games",
  insightsAvg3bv: "Avg 3BV (wins):",
  insightsAvgTime: "avg. time (wins):",
  insightsTimeChart: "Recent game times (sec)",
  insightsNoData: "No data yet.",
  insightsChronoHint: "Older on the left, newer on the right.",
  insightsAchievements: "Achievements",
  pwaTitle: "Daily reminder",
  pwaBody:
    "PWA: service worker and notifications. The browser may show a reminder about once per day (Periodic Background Sync). Server push (VAPID + cron) is out of scope.",
  pwaEnable: "Enable reminder",
  pwaDisable: "Disable",
  pwaOffMsg: "Reminder disabled.",
  pwaNoSw: "Service workers are not supported in this browser.",
  pwaNoNotif: "Notifications are not available.",
  pwaDenied: "Allow notifications for the reminder to work.",
  pwaNoPeriodic:
    "Periodic Background Sync is unavailable (often needs Chrome on Android or an installed PWA; desktop may disable it).",
  pwaScheduled:
    "Reminder scheduled (about once per day). Add the site to the home screen for reliability.",
  pwaErrOn: "Could not enable reminder",
  pwaErrOff: "Could not disable reminder",
  lbTitle: "Daily leaderboard (UTC",
  lbHint:
    "Nickname and time; when signed in, nickname can be taken from email if empty. Submitting requires login (user_id). Table keeps the best time per player per date.",
  lbRefresh: "Refresh",
  lbNick: "Nickname (2–24 chars)",
  lbNickPh: "e.g. Alex",
  lbSubmit: "Submit win",
  lbEmpty: "No entries for this date yet.",
  lbLoading: "Loading…",
  lbRank: "#",
  lbName: "Name",
  lbSeconds: "Time",
  lbNeedLogin: "Sign in to submit your time.",
  lbCfgTitle: "Daily leaderboard (Supabase)",
  lbCfgBody:
    "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and create the table per README.",
  lbErrNick: "Nickname must be 2–24 characters",
  lbErrTime: "Invalid time",
  lbErrCfg: "Supabase is not configured",
  lbErrLoad: "Could not load leaderboard",
  lbErrWrite: "Write error",
  lbOk: "Score submitted",
  lbStatsTitle:
    "Summary for this date (one best time per player, as in the table)",
  lbBestShort: "Best",
  lbMedianShort: "Median",
  lbTop3Short: "Top 3 avg",
  lbPendingVsMedian: "Pending submit: {sec}s — {detail}",
  lbVsMedianFaster: "{d}s faster than median",
  lbVsMedianSlower: "{d}s slower than median",
  lbVsMedianEqual: "same as median",
  authWelcome: "Probabilist",
  authTitle: "Account",
  authTabIn: "Sign in",
  authTabReg: "Register",
  authEmail: "Email",
  authPass: "Password",
  authPassPh: "At least 6 characters",
  authEmailPh: "you@example.com",
  authSubmitIn: "Sign in",
  authSubmitReg: "Create account",
  authBusy: "Please wait…",
  authLogged: "Signed in:",
  authAccount: "Account",
  authOut: "Sign out",
  authCheck: "Checking session…",
  authCfg: "Supabase: set NEXT_PUBLIC_SUPABASE_* in .env.local",
  authErrShort: "Enter email and password (min 6 chars).",
  authErrCfg: "Supabase is not configured",
  authOkReg: "Account created — you are signed in.",
  authOkMail:
    "Check your email to confirm — after the link, your session opens here.",
  authOkIn: "Signed in.",
  authErrUrl: "Could not finish sign-in (link or expiry).",
  authErrOut: "Could not sign out",
  authErrGeneric: "Authentication error",
  obWelcome: "Welcome",
  obIntro: "What you will find here:",
  ob1:
    "Classic Minesweeper: safe first click, difficulty levels, and “Daily” — one board per UTC calendar day for everyone.",
  ob2:
    "Metrics and replay: 3BV, frontier risk, move log — to review games and share results.",
  ob3:
    "Everything in the browser: theme, stats, and history in localStorage — play without a server after the page loads.",
  obStart: "Start",
};

export type Messages = typeof ru;

export function msg(locale: AppLocale): Messages {
  return (locale === "en" ? en : ru) as Messages;
}

export function firstOpenEaseFor(ratio: number, m: Messages): string {
  if (ratio >= 0.28) return m.firstOpenVery;
  if (ratio >= 0.14) return m.firstOpenMid;
  return m.firstOpenTight;
}

export function difficultyLabel(
  id: "beginner" | "intermediate" | "expert" | "daily",
  locale: AppLocale,
): string {
  const m = msg(locale);
  switch (id) {
    case "beginner":
      return m.diffBeginner;
    case "intermediate":
      return m.diffIntermediate;
    case "expert":
      return m.diffExpert;
    case "daily":
      return m.diffDaily;
  }
}

/** Map common Supabase Auth error strings to UI language. */
export function authErrorMessage(message: string, locale: AppLocale): string {
  const m = message.toLowerCase();
  if (locale === "en") {
    if (m.includes("invalid login credentials")) {
      return "Invalid email or password.";
    }
    if (m.includes("email not confirmed")) {
      return "Confirm your email using the link we sent.";
    }
    if (m.includes("user already registered")) {
      return "This email is already registered — sign in instead.";
    }
    if (m.includes("password")) {
      return "Password is too short or does not meet project rules.";
    }
    return message;
  }
  if (m.includes("invalid login credentials")) {
    return "Неверный email или пароль.";
  }
  if (m.includes("email not confirmed")) {
    return "Сначала подтвердите email по ссылке из письма.";
  }
  if (m.includes("user already registered")) {
    return "Этот email уже зарегистрирован — войдите.";
  }
  if (m.includes("password")) {
    return "Пароль слишком короткий или не подходит по правилам проекта.";
  }
  return message;
}
