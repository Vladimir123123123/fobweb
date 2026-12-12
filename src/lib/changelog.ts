import { ChannelType, EmbedBuilder, type Client, type Message } from "discord.js";

/**
 * Анонс версии в канал новостей.
 *
 * `type` говорит, каким голосом говорить и в какой раздел положить пункт:
 * - `feature` — новая возможность;
 * - `fix` — исправление;
 * - `site` — правка сайта;
 * - `bot` — новое умение бота.
 *
 * `description` можно писать по-машинному, на английском:
 * «fixed bug with auth steam». Перед отправкой текст станет живой русской фразой.
 */
export type ChangelogType = "feature" | "fix" | "site" | "bot";

export type ChangelogItem = {
  type: ChangelogType;
  description: string;
};

/**
 * Цвета полоски Embed в духе WARDOGS.
 * У одного сообщения Discord только одна полоска, поэтому:
 * - весь патч про сайт — синий;
 * - весь патч про бота — оранжевый;
 * - одни исправления — зелёный;
 * - одни новые возможности — золото (отдельный акцент, чтобы не слиться с оранжевым бота);
 * - в патче сразу несколько тем — оранжевый акцент WARDOGS, а темы различаются эмодзи разделов.
 */
const COLOR: Record<ChangelogType, `#${string}`> = {
  site: "#1E3A5F",
  bot: "#FF6B00",
  fix: "#2ECC71",
  feature: "#F5A623",
};

const TYPES: ChangelogItem["type"][] = ["feature", "fix", "site", "bot"];

/** Заголовок раздела и маркер пункта. Фиксы отмечаем галочкой, остальное — ромбом, чтобы список читался, а не сливался в абзац. */
const SECTION: Record<ChangelogType, { name: string; bullet: string }> = {
  feature: { name: "✨ Новое", bullet: "🔹" },
  fix: { name: "✅ Исправления", bullet: "✅" },
  site: { name: "🌐 Сайт", bullet: "🔹" },
  bot: { name: "🤖 Бот", bullet: "🔹" },
};

const FOOTER = "WARDOGS Dev Team | Живые новости";

/**
 * Готовая русская формулировка под каждый тип.
 * Падеж уже заложен в строку, чтобы шаблон не клеил «баг с вход».
 */
type Spoken = {
  /** Творительный: «Пофиксили неприятный баг с …». */
  fix: string;
  /** Что завезли: «Завезли долгожданную фичу: …». */
  feature: string;
  /** Что стало удобнее: «На сайте стало удобнее: …». */
  site: string;
  /** Инфинитив: «Наш бот научился …». */
  bot: string;
};

type Word = {
  nom: string;
  ins: string;
  acc: string;
  gen: string;
  verb?: string;
  /** Глагол. Если стоит первым, бот говорит инфинитивом, а не «работать с объявлением». */
  action?: boolean;
  brand?: boolean;
};

function thing(nom: string, ins: string, acc = nom, gen = nom): Word {
  return { nom, ins, acc, gen };
}

function act(verb: string, nom: string, ins: string, acc: string, gen = nom): Word {
  return { nom, ins, acc, gen, verb, action: true };
}

function brand(name: string): Word {
  return { nom: name, ins: name, acc: name, gen: name, brand: true };
}

function asIs(text: string): Word {
  return { nom: text, ins: text, acc: text, gen: text };
}

/** Предметы и действия, которые часто встречаются в сухих описаниях коммитов. */
const WORDS: Record<string, Word> = {
  announce: act("объявлять", "объявление", "объявлением", "объявление"),
  notify: act("предупреждать", "уведомление", "уведомлением", "уведомление"),
  alert: act("предупреждать", "предупреждение", "предупреждением", "предупреждение"),
  show: act("показывать", "показ", "показом", "показ"),
  display: act("показывать", "показ", "показом", "показ"),
  hide: act("скрывать", "скрытие", "скрытием", "скрытие"),
  count: act("считать", "подсчёт", "подсчётом", "подсчёт"),
  sync: act("синхронизировать", "синхронизация", "синхронизацией", "синхронизацию"),
  link: act("привязывать", "привязка", "привязкой", "привязку"),
  open: act("открывать", "открытие", "открытием", "открытие"),
  close: act("закрывать", "закрытие", "закрытием", "закрытие"),
  create: act("создавать", "создание", "созданием", "создание"),
  delete: act("удалять", "удаление", "удалением", "удаление"),
  remove: act("убирать", "удаление", "удалением", "удаление"),
  send: act("отправлять", "отправка", "отправкой", "отправку"),
  grant: act("выдавать", "выдача", "выдачей", "выдачу"),
  give: act("выдавать", "выдача", "выдачей", "выдачу"),
  revoke: act("забирать", "снятие", "снятием", "снятие"),
  verify: act("проверять", "проверка", "проверкой", "проверку"),
  check: act("проверять", "проверка", "проверкой", "проверку"),
  join: act("заходить", "вход", "входом", "вход"),
  leave: act("выходить", "выход", "выходом", "выход"),
  update: act("обновлять", "обновление", "обновлением", "обновление"),
  refresh: act("обновлять", "обновление", "обновлением", "обновление"),
  search: act("искать", "поиск", "поиском", "поиск"),
  filter: act("фильтровать", "фильтр", "фильтром", "фильтр"),
  ban: act("банить", "бан", "баном", "бан"),
  mute: act("мутить", "мут", "мутом", "мут"),
  kick: act("кикать", "кик", "киком", "кик"),
  save: act("сохранять", "сохранение", "сохранением", "сохранение"),
  load: act("загружать", "загрузка", "загрузкой", "загрузку"),
  track: act("отслеживать", "отслеживание", "отслеживанием", "отслеживание"),
  reset: act("сбрасывать", "сброс", "сбросом", "сброс"),
  sort: act("сортировать", "сортировка", "сортировкой", "сортировку"),
  edit: act("редактировать", "правка", "правкой", "правку"),
  rename: act("переименовывать", "переименование", "переименованием", "переименование"),
  timeout: thing("таймаут", "таймаутом"),
  crash: thing("вылет", "вылетом"),
  lag: thing("лаг", "лагом"),
  disconnect: thing("обрыв соединения", "обрывом соединения", "обрыв соединения"),
  button: thing("кнопка", "кнопкой", "кнопку", "кнопки"),
  channel: thing("канал", "каналом", "канал", "канала"),
  role: thing("роль", "ролью", "роль", "роли"),
  message: thing("сообщение", "сообщением", "сообщение", "сообщения"),
  player: thing("игрок", "игроком", "игрока", "игрока"),
  user: thing("игрок", "игроком", "игрока", "игрока"),
  nick: thing("ник", "ником", "ник", "ника"),
  nickname: thing("ник", "ником", "ник", "ника"),
  roster: thing("состав клана", "составом клана", "состав клана", "состава клана"),
  ticket: thing("тикет", "тикетом", "тикет", "тикета"),
  quest: thing("задание", "заданием", "задание", "заданий"),
  calendar: thing("календарь", "календарём", "календарь", "календаря"),
  event: thing("событие", "событием", "событие", "события"),
  match: thing("матч", "матчем", "матч", "матча"),
  clan: thing("клан", "кланом", "клан", "клана"),
  seed: thing("сид", "сидом", "сид", "сида"),
  rating: thing("рейтинг", "рейтингом", "рейтинг", "рейтинга"),
  leaderboard: thing("таблица лидеров", "таблицей лидеров", "таблицу лидеров", "таблицы лидеров"),
  profile: thing("профиль", "профилем", "профиль", "профиля"),
  command: thing("команда", "командой", "команду", "команды"),
  panel: thing("панель", "панелью", "панель", "панели"),
  permission: thing("права", "правами", "права", "прав"),
  permissions: thing("права", "правами", "права", "прав"),
  database: thing("база", "базой", "базу", "базы"),
  mysql: thing("база", "базой", "базу", "базы"),
  server: thing("сервер", "сервером", "сервер", "сервера"),
  voice: thing("голосовой канал", "голосовым каналом", "голосовой канал", "голосового канала"),
  room: thing("комната", "комнатой", "комнату", "комнаты"),
  auth: thing("авторизация", "авторизацией", "авторизацию", "авторизации"),
  login: thing("вход", "входом", "вход", "входа"),
  authentication: thing("авторизация", "авторизацией", "авторизацию", "авторизации"),
  points: thing("очки", "очками", "очки", "очков"),
  coins: thing("очки", "очками", "очки", "очков"),
  reward: thing("награда", "наградой", "награду", "награды"),
  level: thing("уровень", "уровнем", "уровень", "уровня"),
  rank: thing("звание", "званием", "звание", "звания"),
  queue: thing("очередь", "очередью", "очередь", "очереди"),
  invite: thing("приглашение", "приглашением", "приглашение", "приглашения"),
  guest: thing("гость", "гостем", "гостя", "гостя"),
  member: thing("участник", "участником", "участника", "участника"),
  news: thing("новости", "новостями", "новости", "новостей"),
  image: thing("картинка", "картинкой", "картинку", "картинки"),
  picture: thing("картинка", "картинкой", "картинку", "картинки"),
  file: thing("файл", "файлом", "файл", "файла"),
  icon: thing("значок", "значком", "значок", "значка"),
  badge: thing("значок", "значком", "значок", "значка"),
  color: thing("цвет", "цветом", "цвет", "цвета"),
  colour: thing("цвет", "цветом", "цвет", "цвета"),
  name: thing("имя", "именем", "имя", "имени"),
  list: thing("список", "списком", "список", "списка"),
  table: thing("таблица", "таблицей", "таблицу", "таблицы"),
  history: thing("история", "историей", "историю", "истории"),
  status: thing("статус", "статусом", "статус", "статуса"),
  map: thing("карта", "картой", "карту", "карты"),
  rule: thing("правило", "правилом", "правило", "правила"),
  rules: thing("правила", "правилами", "правила", "правил"),
  chat: thing("чат", "чатом", "чат", "чата"),
  mention: thing("упоминание", "упоминанием", "упоминание", "упоминания"),
  ping: thing("пинг", "пингом", "пинг", "пинга"),
  spam: thing("спам", "спамом", "спам", "спама"),
  duplicate: thing("дубль", "дублем", "дубль", "дубля"),
  page: thing("страница", "страницей", "страницу", "страницы"),
  form: thing("форма", "формой", "форму", "формы"),
  modal: thing("окно", "окном", "окно", "окна"),
  password: thing("пароль", "паролем", "пароль", "пароля"),
  shop: thing("магазин", "магазином", "магазин", "магазина"),
  payment: thing("оплата", "оплатой", "оплату", "оплаты"),
  log: thing("лог", "логом", "лог", "лога"),
  online: thing("онлайн", "онлайном", "онлайн", "онлайна"),
  steam: brand("Steam"),
  elo: brand("ELO"),
  vip: brand("VIP"),
  api: brand("API"),
  rcon: brand("RCON"),
  discord: brand("Discord"),
  nightwatch: brand("Nightwatch"),
};

/**
 * «on voice channel» — это место, а не ещё один предмет.
 * Ключ из одного или двух слов, значение уже готовая русская обстоятельственная фраза.
 */
const PLACES: Record<string, string> = {
  "voice channel": "в голосовом канале",
  "voice room": "в голосовой комнате",
  "voice rooms": "в голосовых комнатах",
  voice: "в голосовом канале",
  mobile: "на телефоне",
  phone: "на телефоне",
  site: "на сайте",
  website: "на сайте",
  page: "на странице",
  server: "на сервере",
  join: "при входе",
  start: "при старте",
  ticket: "в тикете",
  chat: "в чате",
};

/** Слова, которые в коммите есть, а в новости игрокам не нужны. */
const FILLERS = new Set([
  "a",
  "an",
  "the",
  "of",
  "and",
  "our",
  "your",
  "some",
  "just",
  "really",
  "very",
  "now",
  "new",
  "bug",
  "issue",
  "problem",
  "error",
  "glitch",
  "fixed",
  "fix",
  "hotfix",
  "patched",
  "patch",
  "added",
  "add",
  "that",
  "this",
  "it",
  "to",
  "from",
  "into",
  "onto",
  "by",
  "we",
  "i",
]);

/**
 * Узкие сюжеты WARDOGS. Более точное правило стоит выше общего:
 * «elo leaderboard» не должен превращаться просто в «ELO».
 */
const PHRASES: { re: RegExp; spoken: Spoken }[] = [
  {
    re: /\b(auth|login|log in|sign in|signin|authentication)\b.*\bsteam\b|\bsteam\b.*\b(auth|login|log in|sign in|signin|authentication)\b/,
    spoken: {
      fix: "авторизацией через Steam",
      feature: "вход через Steam",
      site: "входить через Steam без лишних кругов",
      bot: "впускать игроков через Steam",
    },
  },
  {
    re: /\b(announce|notify|alert|post|publish|write)\b.*\b(seed|seeding)\b|\b(seed|seeding)\b.*\b(announce|alert|news|notify)\b/,
    spoken: {
      fix: "объявлением, что серверу нужен сид",
      feature: "объявление, когда серверу нужен сид",
      site: "видно, когда серверу нужен сид",
      bot: "объявлять, когда серверу нужен сид",
    },
  },
  {
    re: /\b(elo|rating)\b.*\b(leaderboard|board|table|ladder)\b|\bleaderboard\b/,
    spoken: {
      fix: "таблицей лидеров по ELO",
      feature: "таблицу лидеров по ELO",
      site: "смотреть таблицу лидеров по ELO",
      bot: "показывать таблицу лидеров по ELO",
    },
  },
  {
    re: /(elo).*(sync|history)|(sync|history).*(elo)/,
    spoken: {
      fix: "синхронизацией рейтинга ELO",
      feature: "историю рейтинга ELO",
      site: "рейтинг ELO, который обновляется сам",
      bot: "подтягивать рейтинг ELO",
    },
  },
  {
    re: /roster.*(filter|search)|(filter|search).*roster|clan.*filter/,
    spoken: {
      fix: "фильтром состава клана",
      feature: "фильтр состава клана",
      site: "фильтр состава клана",
      bot: "фильтровать состав клана",
    },
  },
  {
    re: /\b(verify|verification)\b.*\bsteam\b|\bsteam\b.*\b(verify|verification)\b/,
    spoken: {
      fix: "проверкой Steam в верификации",
      feature: "проверку Steam прямо в тикете",
      site: "верификация без лишних шагов",
      bot: "проверять Steam и закрывать верификацию",
    },
  },
  {
    re: /^(the )?(server )?seed(ing)?$/,
    spoken: {
      fix: "сидом сервера",
      feature: "сид сервера",
      site: "статус сида",
      bot: "следить за сидом сервера",
    },
  },
  {
    re: /^(the )?elo( rating)?$/,
    spoken: {
      fix: "подсчётом ELO",
      feature: "рейтинг ELO",
      site: "рейтинг ELO",
      bot: "считать рейтинг ELO",
    },
  },
];

/** Снимаем канцелярию коммита: fixed bug with / added / bot can now. */
const LEADING = [
  /^(?:we\s+|i\s+|just\s+)*(?:have\s+)?(?:fixed|fix|bugfix|hotfix|resolved|resolve|patched|patch|closed)\s+(?:a\s+|an\s+|the\s+)?(?:nasty\s+|small\s+|annoying\s+|bad\s+)?(?:bug|issue|problem|error|glitch)\s+(?:with|in|on|for|of|when)\s+/,
  /^(?:fixed|fix|bugfix|hotfix|resolved|resolve|patched|patch)\s+(?:a\s+|an\s+|the\s+)?(?:bug|issue|problem|error|glitch)\s+(?:with|in|on|for)\s+/,
  /^(?:fixed|fix|bugfix|resolved|patched)\s+/,
  /^(?:added|add|implemented|implement|introduced|introduce|shipped|created|create)\s+(?:a\s+|an\s+|the\s+|new\s+|feature\s+)*/,
  /^(?:updated|update|improved|improve|changed|change|tweaked|tweak|redesigned|redesign)\s+(?:a\s+|an\s+|the\s+)?(?:site\s+|website\s+|page\s+|bot\s+)?/,
  /^(?:the\s+)?bot\s+(?:can\s+|now\s+|has\s+learned\s+|learned\s+|is\s+able\s+to\s+|able\s+to\s+)+/,
  /^(?:now\s+can|can\s+now|able\s+to|now)\s+/,
];

function normalize(raw: string) {
  return raw
    .replace(/([a-zа-яё])([A-ZА-ЯЁ])/g, "$1 $2")
    .replace(/[-_./]+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function stripMachine(text: string) {
  let value = text;
  for (let pass = 0; pass < 5; pass++) {
    let next = value;
    for (const rule of LEADING) next = next.replace(rule, "").trim();
    // Пустую строку не принимаем: лучше оставить прошлый осмысленный кусок, чем говорить «баг с .».
    if (!next || next === value) break;
    value = next;
  }
  return value;
}

function finish(sentence: string) {
  const clean = sentence.replace(/\s+/g, " ").replace(/\s+([,.:;])/g, "$1").trim();
  if (!clean) return clean;
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`;
}

function isRussian(text: string) {
  const ru = text.match(/[а-яё]/gi)?.length ?? 0;
  const en = text.match(/[a-z]/gi)?.length ?? 0;
  return ru > 0 && ru >= en;
}

/**
 * Уже живая фраза не оборачивается второй раз.
 * Не используем \b: в JS это граница только между латиницей, кириллица для него «не буква».
 */
function alreadyLive(text: string) {
  const lower = text.toLowerCase();
  return ["пофиксили", "завезли", "на сайте стало", "наш бот научился"].some((prefix) => lower.startsWith(prefix));
}

function wrapRussian(type: ChangelogType, text: string) {
  const clean = text.replace(/[.!\s]+$/g, "").trim();
  if (alreadyLive(clean)) return finish(clean);
  const lower = clean.charAt(0).toLowerCase() + clean.slice(1);
  if (type === "fix") return finish(`Пофиксили неприятный баг с ${lower.replace(/^с\s+/, "")}`);
  if (type === "feature") return finish(`Завезли долгожданную фичу: ${lower}`);
  if (type === "site") return finish(`На сайте стало удобнее: ${lower}`);
  return finish(`Наш бот научился ${lower.replace(/^научился\s+/, "")}`);
}

function render(type: ChangelogType, spoken: Spoken) {
  if (type === "fix") return finish(`Пофиксили неприятный баг с ${spoken.fix}`);
  if (type === "feature") return finish(`Завезли долгожданную фичу: ${spoken.feature}`);
  if (type === "site") return finish(`На сайте стало удобнее: ${spoken.site}`);
  return finish(`Наш бот научился ${spoken.bot}`);
}

function lookup(token: string) {
  if (WORDS[token]) return WORDS[token];
  // «roles» → role, «matches» → match. Сначала -es, потом -s, и только если такое слово есть в словаре.
  if (token.endsWith("es") && WORDS[token.slice(0, -2)]) return WORDS[token.slice(0, -2)];
  if (token.endsWith("s") && WORDS[token.slice(0, -1)]) return WORDS[token.slice(0, -1)];
  return undefined;
}

function withTail(word: Word, via: boolean) {
  if (via || word.brand) return `через ${word.nom}`;
  const prep = /^[сзшжщ]/i.test(word.ins) ? "со" : "с";
  return `${prep} ${word.ins}`;
}

const PREPS = new Set(["on", "in", "at", "when", "during"]);

/** «фильтр состава», «список заданий» — в русском контейнер встаёт впереди. */
const CONTAINERS = new Set(["список", "фильтр", "таблица", "панель", "страница", "кнопка"]);

function isReady(seg: Word) {
  return seg.nom === seg.ins && seg.acc === seg.gen;
}

/** Бренд после предмета («роль VIP») и контейнер впереди («фильтр состава»). */
function polish(list: Word[]): Word[] {
  if (list.length < 2) return list;
  const [head, ...tail] = list;
  const rest = polish(tail);
  const second = rest[0];
  if (head.brand && !isReady(second)) return [second, head, ...rest.slice(1)];
  if (!head.action && !head.brand && !isReady(head) && CONTAINERS.has(second.nom)) {
    return [second, asIs(head.gen), ...rest.slice(1)];
  }
  return [head, ...rest];
}

function joinSpoken(list: Word[], key: "nom" | "ins" | "acc") {
  return list
    .map((seg, index) => (index === 0 ? seg[key] : isReady(seg) ? seg.nom : seg.gen))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Собираем фразу из словаря, если готового сюжета не нашлось. Незнакомое слово оставляем как есть, без выдуманного перевода. */
function fallbackSpoken(core: string): Spoken {
  const tokens = core.split(" ").filter(Boolean);
  const segs: Word[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (FILLERS.has(token)) continue;
    const next = tokens[i + 1];
    const ahead = tokens[i + 2];
    if (PREPS.has(token) && next) {
      const two = ahead ? `${next} ${ahead}` : "";
      // «on voice channel»: предлог и оба слова места съедаем сразу, иначе «channel» останется лишним предметом.
      if (two && PLACES[two]) {
        segs.push(asIs(PLACES[two]));
        i += 2;
        continue;
      }
      if (PLACES[next]) {
        segs.push(asIs(PLACES[next]));
        i += 1;
        continue;
      }
    }
    if (token === "voice" && next && (next === "channel" || next === "room" || next === "rooms")) {
      segs.push(WORDS.voice);
      i += 1;
      continue;
    }
    if ((token === "via" || token === "through" || token === "using" || token === "with") && next && !FILLERS.has(next)) {
      const word = lookup(next) ?? asIs(next);
      segs.push(asIs(withTail(word, token !== "with" || Boolean(word.brand))));
      i += 1;
      continue;
    }
    if (token === "for" && next && !FILLERS.has(next)) {
      const word = lookup(next) ?? asIs(next);
      segs.push(asIs(`для ${word.gen}`));
      i += 1;
      continue;
    }
    const known = lookup(token);
    segs.push(known ?? asIs(token));
  }

  if (segs.length === 0) {
    return {
      fix: "этим местом",
      feature: "небольшое, но приятное улучшение",
      site: "мелочь, которую давно просили",
      bot: "делать это аккуратнее",
    };
  }

  const ordered = polish(segs);
  const [first, ...rest] = ordered;
  const bot =
    first.action && first.verb
      ? rest.length
        ? `${first.verb} ${joinSpoken(rest, "acc")}`
        : first.verb
      : `работать с ${joinSpoken(ordered, "ins")}`;

  return {
    fix: joinSpoken(ordered, "ins"),
    feature: joinSpoken(ordered, "acc"),
    site: joinSpoken(ordered, "nom"),
    bot,
  };
}

function spokenFor(core: string): Spoken {
  for (const phrase of PHRASES) {
    if (phrase.re.test(core)) return phrase.spoken;
  }
  return fallbackSpoken(core);
}

/**
 * Машинное описание → одна живая фраза на русском.
 * Тип нужен потому, что одна и та же правка звучит по-разному:
 * фикс — «пофиксили баг с …», фича — «завезли …», сайт — «стало удобнее», бот — «научился …».
 */
export function humanizeChange(type: ChangelogType, description: string) {
  const source = description.trim();
  if (isRussian(source)) return wrapRussian(type, source);
  const core = stripMachine(normalize(source));
  return render(type, spokenFor(core || normalize(source)));
}

function assertVersion(version: string) {
  const label = version.trim();
  if (!label) throw new Error("Укажите версию, например v1.0.5.");
  return label;
}

function assertChanges(changes: ChangelogItem[]) {
  if (!Array.isArray(changes) || changes.length === 0) {
    throw new Error("Нечего анонсировать: передайте хотя бы одно изменение.");
  }
  for (const item of changes) {
    if (!item || !TYPES.includes(item.type)) {
      throw new Error(`Неизвестный тип «${String(item?.type)}». Нужен feature, fix, site или bot.`);
    }
    if (typeof item.description !== "string" || !item.description.trim()) {
      throw new Error("У каждого изменения должен быть текст в description.");
    }
  }
}

/** Цвет полоски: цвет единственной темы, а если темы перемешаны — оранжевый WARDOGS. */
function accent(changes: ChangelogItem[]) {
  const score: Record<ChangelogType, number> = { feature: 0, fix: 0, site: 0, bot: 0 };
  for (const item of changes) score[item.type] += 1;
  const ranked = (Object.keys(score) as ChangelogType[]).sort((a, b) => score[b] - score[a]);
  const top = ranked[0];
  const second = ranked[1];
  if (score[top] > score[second]) return COLOR[top];
  return COLOR.bot;
}

function lead(types: ChangelogType[]) {
  const unique = [...new Set(types)];
  if (unique.length !== 1) return "Свежая версия уже на сервере. Ниже — что изменилось, обычными словами.";
  if (unique[0] === "fix") return "Подлатали то, что мешало. Можно спокойно заходить и играть.";
  if (unique[0] === "feature") return "В этой версии есть новое — загляните, вдруг как раз то, чего ждали.";
  if (unique[0] === "site") return "Сайт стал спокойнее: меньше лишних шагов и понятнее, куда нажимать.";
  return "Бот подрос и забрал на себя ещё немного рутины.";
}

/** Режем список по строкам, чтобы поле Embed не превысило лимит Discord в 1024 символа. */
function splitLines(text: string, limit: number) {
  const parts: string[] = [];
  let buf = "";
  for (const line of text.split("\n")) {
    const piece = line.length > limit ? `${line.slice(0, limit - 1)}…` : line;
    const next = buf ? `${buf}\n${piece}` : piece;
    if (buf && next.length > limit) {
      parts.push(buf);
      buf = piece;
    } else {
      buf = next;
    }
  }
  if (buf) parts.push(buf);
  return parts;
}

function groupsOf(changes: ChangelogItem[]) {
  const order: ChangelogType[] = [];
  const lines = new Map<ChangelogType, string[]>();
  for (const item of changes) {
    if (!lines.has(item.type)) {
      lines.set(item.type, []);
      order.push(item.type);
    }
    // Длинный машинный абзац обрезаем до пункта списка, иначе новость превращается в простыню.
    const description = item.description.trim().slice(0, 400);
    lines.get(item.type)?.push(humanizeChange(item.type, description));
  }
  return order.map((type) => ({ type, lines: lines.get(type) ?? [] }));
}

/**
 * Собирает Embed, не отправляя его. Удобно проверить текст и цвет до публикации.
 * `now` — текущее время; Discord покажет его каждому в своём часовом поясе.
 */
export function buildChangelogEmbed(version: string, changes: ChangelogItem[], now = new Date()) {
  const label = assertVersion(version);
  assertChanges(changes);
  const groups = groupsOf(changes);
  const fields: { name: string; value: string }[] = [];
  for (const group of groups) {
    const body = group.lines.map((line) => `${SECTION[group.type].bullet} ${line}`).join("\n");
    splitLines(body, 1000).forEach((part, index) => {
      const name = index === 0 ? SECTION[group.type].name : `${SECTION[group.type].name} · ${index + 1}`;
      fields.push({ name: name.slice(0, 256), value: part });
    });
  }

  const title = `🚀 Обновление WARDOGS | Версия ${label}`.slice(0, 256);
  const description = lead(changes.map((item) => item.type));
  let used = title.length + description.length + FOOTER.length;
  const kept: { name: string; value: string }[] = [];
  for (const field of fields) {
    if (kept.length >= 25 || used + field.name.length + field.value.length > 5500) {
      kept.push({
        name: "Дальше",
        value: "Остальное не влезло в одно сообщение. Разбейте анонс на две версии.",
      });
      break;
    }
    kept.push(field);
    used += field.name.length + field.value.length;
  }

  return new EmbedBuilder()
    .setColor(accent(changes))
    .setTitle(title)
    .setDescription(description)
    .addFields(kept)
    .setFooter({ text: FOOTER })
    .setTimestamp(now);
}

/**
 * Отправляет анонс в канал новостей.
 *
 * Пример для версии v1.0.5. Порядок типов в массиве — это порядок разделов в Embed.
 * Канал — id «📰・новости». Время ставится само, в момент вызова.
 *
 * ```ts
 * await sendChangelog(client, channelId, "v1.0.5", [
 *   { type: "feature", description: "added elo leaderboard" },
 *   { type: "site", description: "improved roster filter" },
 *   { type: "bot", description: "bot can now announce server seed" },
 *   { type: "fix", description: "fixed bug with auth steam" },
 * ]);
 * ```
 *
 * В канал уйдёт один Embed:
 * - заголовок «🚀 Обновление WARDOGS | Версия v1.0.5»;
 * - четыре раздела с пунктами 🔹 / ✅, а не сплошной абзац;
 * - футер «WARDOGS Dev Team | Живые новости»;
 * - текущее время.
 * Если канал — канал объявлений, сообщение ещё и публикуется подписчикам.
 */
export async function sendChangelog(
  client: Client,
  channelId: string,
  version: string,
  changes: ChangelogItem[],
): Promise<Message> {
  const embed = buildChangelogEmbed(version, changes);
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased() || channel.isDMBased()) {
    throw new Error("Канал новостей не найден или в него нельзя отправить сообщение.");
  }
  const sent = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  // Публикация в канале объявлений. Нет права — пост всё равно остаётся в самом канале.
  if (channel.type === ChannelType.GuildAnnouncement) {
    await sent.crosspost().catch(() => undefined);
  }
  return sent;
}
