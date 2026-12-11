// Адвент-календарь Клодика: по одному подарку на каждый день сезона.
// Сезон: с 1 декабря по 14 января включительно, всего 45 дней.
// Индекс дня: 0 = 1 декабря, 30 = 31 декабря, 31 = 1 января, 44 = 14 января.
// Файл - чистые данные: без импортов, без ввода-вывода, без Date.now() и Math.random().

// Дополнительная деталь наряда
export type Extra =
  | 'none'
  | 'star'
  | 'holly'
  | 'earmuffs'
  | 'antlers'
  | 'bow'
  | 'santa'
  | 'crown'
  | 'glasses'
  | 'mittens'

// Наряд: шапка и шарф
export type Outfit = {
  id: string // латиницей, уникальный, например 'aurora'
  name: string // по-русски, например 'Северное сияние'
  hat: string // цвет купола шапки, #rrggbb
  hatBand: string // отворот и помпон
  hatStripe: string // полоска на шапке
  scarf: string // основной цвет шарфа
  scarfShade: string // тень шарфа, темнее основного
  extra: Extra // дополнительная деталь наряда
}

// Режим гирлянды из пяти лампочек
export type GarlandMode = 'color' | 'warm' | 'aurora' | 'run' | 'candy' | 'ice'

// Праздничный эффект
export type EffectKind = 'salute' | 'wave' | 'star'

// Подарок дня: одна из четырёх разновидностей
export type Gift =
  | { day: number; kind: 'outfit'; title: string; note: string; outfit: Outfit }
  | { day: number; kind: 'garland'; title: string; note: string; garland: GarlandMode }
  | { day: number; kind: 'phrase'; title: string; note: string; phrase: string }
  | { day: number; kind: 'effect'; title: string; note: string; effect: EffectKind }

export const SEASON_DAYS = 45

// Наряд по умолчанию: бирюзовая классика
export const DEFAULT_OUTFIT: Outfit = {
  id: 'classic',
  name: 'Классика',
  hat: '#29c7d6',
  hatBand: '#f1f6fb',
  hatStripe: '#e9f6f8',
  scarf: '#29c7d6',
  scarfShade: '#1b8f9c',
  extra: 'none',
}

// Гирлянда по умолчанию: разноцветная
export const DEFAULT_GARLAND: GarlandMode = 'color'

// Сорок пять подарков, по одному на день. Индекс в массиве равен полю day.
export const GIFTS: readonly Gift[] = [
  // 1 декабря
  {
    day: 0,
    kind: 'outfit',
    title: 'Северное сияние',
    note: 'Накинул сияние на шапку. Идёт мне, да?',
    outfit: {
      id: 'aurora',
      name: 'Северное сияние',
      hat: '#4c6ef5',
      hatBand: '#e7fff4',
      hatStripe: '#7be0b8',
      scarf: '#22b573',
      scarfShade: '#17855a',
      extra: 'none',
    },
  },
  {
    day: 1,
    kind: 'phrase',
    title: 'Тёплая мысль',
    note: 'Держи доброе слово на сегодня.',
    phrase: 'Пусть сборка будет зелёной, как северное сияние.',
  },
  {
    day: 2,
    kind: 'effect',
    title: 'Падающая звезда',
    note: 'Загадывай желание, пока она летит.',
    effect: 'star',
  },
  {
    day: 3,
    kind: 'outfit',
    title: 'Наряд старателя',
    note: 'Пойду мыть золото из старых логов.',
    outfit: {
      id: 'prospector',
      name: 'Старатель',
      hat: '#c9861a',
      hatBand: '#f3e3c3',
      hatStripe: '#7a4b12',
      scarf: '#5b7c99',
      scarfShade: '#3f5a73',
      extra: 'none',
    },
  },
  {
    day: 4,
    kind: 'garland',
    title: 'Тёплые огоньки',
    note: 'Теперь гирлянда светит мягким янтарём.',
    garland: 'warm',
  },
  {
    day: 5,
    kind: 'phrase',
    title: 'Про мороз',
    note: 'Мороз крепчает, а мы работаем в тепле.',
    phrase: 'Мороз за окном, а в коде тепло и уютно.',
  },
  {
    day: 6,
    kind: 'outfit',
    title: 'Остролист',
    note: 'Зелёная шапка с красной ягодкой. Колется, зато красиво.',
    outfit: {
      id: 'holly',
      name: 'Остролист',
      hat: '#2f8f4e',
      hatBand: '#ffffff',
      hatStripe: '#d6423f',
      scarf: '#d6423f',
      scarfShade: '#9e2b28',
      extra: 'holly',
    },
  },
  {
    day: 7,
    kind: 'effect',
    title: 'Волна света',
    note: 'Смотри, по гирлянде побежал свет.',
    effect: 'wave',
  },
  {
    day: 8,
    kind: 'phrase',
    title: 'Про чай',
    note: 'Заварил тебе мысленно чаю с малиной.',
    phrase: 'Чай с малиной лечит любой баг. Почти любой.',
  },
  {
    day: 9,
    kind: 'outfit',
    title: 'Тёплые наушники',
    note: 'Уши в тепле, а голова ясная.',
    outfit: {
      id: 'earmuffs',
      name: 'Тёплые наушники',
      hat: '#f08a24',
      hatBand: '#fff3e0',
      hatStripe: '#ffd08a',
      scarf: '#3b82d9',
      scarfShade: '#2a5ea3',
      extra: 'earmuffs',
    },
  },
  {
    day: 10,
    kind: 'garland',
    title: 'Гирлянда-сияние',
    note: 'Лампочки переливаются, как небо над тайгой.',
    garland: 'aurora',
  },
  {
    day: 11,
    kind: 'phrase',
    title: 'Про тайгу',
    note: 'Тайга советует не торопиться.',
    phrase: 'Тайга тихая, как хорошо отлаженный сервис.',
  },
  {
    day: 12,
    kind: 'outfit',
    title: 'Таёжный олень',
    note: 'Рога выросли сами, я тут ни при чём.',
    outfit: {
      id: 'antlers',
      name: 'Таёжный олень',
      hat: '#8b5a3c',
      hatBand: '#f1e4d0',
      hatStripe: '#d9b382',
      scarf: '#d9a441',
      scarfShade: '#a67a22',
      extra: 'antlers',
    },
  },
  {
    day: 13,
    kind: 'effect',
    title: 'Звёздный дождь',
    note: 'Звёзды сыплются, подставляй ладони.',
    effect: 'star',
  },
  {
    day: 14,
    kind: 'phrase',
    title: 'Про снег',
    note: 'Снег идёт, и это хороший знак.',
    phrase: 'Снег идёт, дедлайн ждёт, чай стынет. Всё норм.',
  },
  {
    day: 15,
    kind: 'garland',
    title: 'Бегущие огни',
    note: 'Огоньки бегают наперегонки. Я за красный.',
    garland: 'run',
  },
  {
    day: 16,
    kind: 'outfit',
    title: 'Звезда на шапке',
    note: 'Теперь я сам себе путеводная звезда.',
    outfit: {
      id: 'star',
      name: 'Звезда на шапке',
      hat: '#f5b700',
      hatBand: '#ffffff',
      hatStripe: '#fff2c4',
      scarf: '#4c6ef5',
      scarfShade: '#3249b5',
      extra: 'star',
    },
  },
  {
    day: 17,
    kind: 'phrase',
    title: 'Про коммиты',
    note: 'Маленький совет от тёплой искры.',
    phrase: 'Маленький коммит, как тёплая варежка: всегда кстати.',
  },
  {
    day: 18,
    kind: 'effect',
    title: 'Волна снежинок',
    note: 'Лёгкая метель только для нас двоих.',
    effect: 'wave',
  },
  {
    day: 19,
    kind: 'outfit',
    title: 'Праздничный бант',
    note: 'Завязал бант сам. Почти получилось ровно.',
    outfit: {
      id: 'bow',
      name: 'Праздничный бант',
      hat: '#ee6aa7',
      hatBand: '#fff0f6',
      hatStripe: '#ffc2dc',
      scarf: '#ee6aa7',
      scarfShade: '#b03a73',
      extra: 'bow',
    },
  },
  {
    day: 20,
    kind: 'garland',
    title: 'Леденцовая гирлянда',
    note: 'Лампочки как леденцы. Только не облизывай.',
    garland: 'candy',
  },
  {
    day: 21,
    kind: 'phrase',
    title: 'Про перерыв',
    note: 'Скажу тебе то, что ты давно ждал.',
    phrase: 'Выгляни в окно: там зима, а ты молодец.',
  },
  {
    day: 22,
    kind: 'outfit',
    title: 'Очки программиста',
    note: 'В очках я вижу баги за три сугроба.',
    outfit: {
      id: 'glasses',
      name: 'Очки программиста',
      hat: '#708090',
      hatBand: '#ffffff',
      hatStripe: '#cfd8e3',
      scarf: '#f2994a',
      scarfShade: '#c06a1a',
      extra: 'glasses',
    },
  },
  // 24 декабря
  {
    day: 23,
    kind: 'phrase',
    title: 'Сочельник',
    note: 'Сегодня сочельник, самый тихий вечер зимы.',
    phrase: 'Пусть дома будет тепло, а в проде тихо.',
  },
  // 25 декабря
  {
    day: 24,
    kind: 'effect',
    title: 'Рождественская звезда',
    note: 'С Рождеством! Зажигаю звезду над тайгой.',
    effect: 'star',
  },
  {
    day: 25,
    kind: 'outfit',
    title: 'Тёплые варежки',
    note: 'Варежки на резинке, чтобы не потерять.',
    outfit: {
      id: 'mittens',
      name: 'Тёплые варежки',
      hat: '#ae3ec9',
      hatBand: '#f8f0fc',
      hatStripe: '#e5b8f4',
      scarf: '#1098ad',
      scarfShade: '#0b7285',
      extra: 'mittens',
    },
  },
  {
    day: 26,
    kind: 'phrase',
    title: 'Про тишину',
    note: 'Между праздниками тоже бывает уют.',
    phrase: 'Между праздниками даже баги отдыхают.',
  },
  {
    day: 27,
    kind: 'garland',
    title: 'Ледяная гирлянда',
    note: 'Лампочки стали холодными и звонкими.',
    garland: 'ice',
  },
  {
    day: 28,
    kind: 'outfit',
    title: 'Иней на шапке',
    note: 'Иней сам нарисовал узор. Не стряхиваю.',
    outfit: {
      id: 'frost',
      name: 'Иней на шапке',
      hat: '#82c91e',
      hatBand: '#f4fce3',
      hatStripe: '#d8f5a2',
      scarf: '#845ef7',
      scarfShade: '#5f3dc4',
      extra: 'none',
    },
  },
  {
    day: 29,
    kind: 'phrase',
    title: 'Про год',
    note: 'Год почти позади, и я хочу сказать спасибо.',
    phrase: 'Год был большой. Спасибо, что ты в нём со мной.',
  },
  // 31 декабря
  {
    day: 30,
    kind: 'outfit',
    title: 'Костюм Деда Мороза',
    note: 'Сегодня я Дед Мороз. С наступающим!',
    outfit: {
      id: 'santa',
      name: 'Дед Мороз',
      hat: '#e23a4a',
      hatBand: '#ffffff',
      hatStripe: '#ffffff',
      scarf: '#e23a4a',
      scarfShade: '#a82434',
      extra: 'santa',
    },
  },
  // 1 января
  {
    day: 31,
    kind: 'effect',
    title: 'С Новым годом!',
    note: 'Ура! Салют в честь Нового года!',
    effect: 'salute',
  },
  {
    day: 32,
    kind: 'phrase',
    title: 'Про планы',
    note: 'Новый год, а планы всё те же. Уютные.',
    phrase: 'Новый год, новые ветки, старые добрые тесты.',
  },
  {
    day: 33,
    kind: 'outfit',
    title: 'Брусничная шапка',
    note: 'Цвет спелой брусники, как с зимней поляны.',
    outfit: {
      id: 'berry',
      name: 'Брусничная шапка',
      hat: '#a61e4d',
      hatBand: '#fff0f6',
      hatStripe: '#f783ac',
      scarf: '#ffa94d',
      scarfShade: '#d9822b',
      extra: 'none',
    },
  },
  {
    day: 34,
    kind: 'effect',
    title: 'Северная волна',
    note: 'Тёплая волна света, прямо с севера.',
    effect: 'wave',
  },
  {
    day: 35,
    kind: 'phrase',
    title: 'Про отдых',
    note: 'Отдыхать тоже нужно уметь.',
    phrase: 'Каникулы - тоже часть рабочего процесса.',
  },
  {
    day: 36,
    kind: 'outfit',
    title: 'Кедровый наряд',
    note: 'Пахнет кедром и немного шишками.',
    outfit: {
      id: 'cedar',
      name: 'Кедровый наряд',
      hat: '#0ca678',
      hatBand: '#e6fcf5',
      hatStripe: '#96f2d7',
      scarf: '#d9480f',
      scarfShade: '#a63a0c',
      extra: 'none',
    },
  },
  // 7 января, православное Рождество
  {
    day: 37,
    kind: 'phrase',
    title: 'Рождество',
    note: 'Сегодня Рождество, и я искренне рад.',
    phrase: 'С Рождеством! Пусть дома будет мир, а в чате тепло.',
  },
  {
    day: 38,
    kind: 'phrase',
    title: 'Про свечу',
    note: 'Тихий вечер, свеча и никаких алертов.',
    phrase: 'Свеча горит, терминал мерцает. Хорошо.',
  },
  {
    day: 39,
    kind: 'outfit',
    title: 'Ледяной наряд',
    note: 'Голубой, как лёд на таёжной речке.',
    outfit: {
      id: 'ice',
      name: 'Ледяной наряд',
      hat: '#4dabf7',
      hatBand: '#e7f5ff',
      hatStripe: '#a5d8ff',
      scarf: '#e8590c',
      scarfShade: '#b04508',
      extra: 'none',
    },
  },
  {
    day: 40,
    kind: 'phrase',
    title: 'Про зиму',
    note: 'Зима длинная, но я никуда не денусь.',
    phrase: 'Зима длинная, но мы с тобой подольше.',
  },
  {
    day: 41,
    kind: 'effect',
    title: 'Салют над приисками',
    note: 'Ещё один салют, потому что праздник не кончился.',
    effect: 'salute',
  },
  {
    day: 42,
    kind: 'outfit',
    title: 'Закатный наряд',
    note: 'Цвет зимнего заката над тайгой.',
    outfit: {
      id: 'sunset',
      name: 'Закатный наряд',
      hat: '#ff7a59',
      hatBand: '#fff1ec',
      hatStripe: '#ffc9b8',
      scarf: '#7048e8',
      scarfShade: '#4f2fb5',
      extra: 'none',
    },
  },
  // 13 января, канун Старого Нового года
  {
    day: 43,
    kind: 'phrase',
    title: 'Старый Новый год',
    note: 'Завтра Старый Новый год, праздник ещё не кончился.',
    phrase: 'Старый Новый год: ещё одна причина улыбнуться.',
  },
  // 14 января, финал
  {
    day: 44,
    kind: 'outfit',
    title: 'Корона на финал',
    note: 'Старый Новый год! Теперь я король тайги.',
    outfit: {
      id: 'crown',
      name: 'Корона тайги',
      hat: '#7048e8',
      hatBand: '#ffd43b',
      hatStripe: '#ffd43b',
      scarf: '#ffd43b',
      scarfShade: '#c99a0a',
      extra: 'crown',
    },
  },
]

// Индекс дня сезона по местному времени: 0..44, вне сезона null. Год любой.
export function dayIndex(now: Date): number | null {
  const month = now.getMonth()
  const date = now.getDate()
  if (month === 11) return date - 1
  if (month === 0 && date <= 14) return 30 + date
  return null
}

// Подарок на день или null, если дня нет в сезоне
export function giftFor(day: number): Gift | null {
  if (!Number.isInteger(day) || day < 0 || day >= SEASON_DAYS) return null
  return GIFTS[day] ?? null
}

// Дни 0..today, которых ещё нет среди открытых, по возрастанию
export function availableDays(today: number | null, opened: readonly number[]): number[] {
  if (today === null) return []
  const last = Math.min(today, SEASON_DAYS - 1)
  const result: number[] = []
  for (let d = 0; d <= last; d++) {
    if (!opened.includes(d)) result.push(d)
  }
  return result
}

// Дни открытых подарков по порядку, без повторов и без неверных значений
function openedSorted(opened: readonly number[]): number[] {
  const days: number[] = []
  for (const d of opened) {
    if (Number.isInteger(d) && d >= 0 && d < SEASON_DAYS && !days.includes(d)) days.push(d)
  }
  return days.sort((a, b) => a - b)
}

// Доступные наряды: обычный первым, затем из открытых подарков
export function unlockedOutfits(opened: readonly number[]): Outfit[] {
  const result: Outfit[] = [DEFAULT_OUTFIT]
  for (const d of openedSorted(opened)) {
    const gift = GIFTS[d]
    if (gift && gift.kind === 'outfit') result.push(gift.outfit)
  }
  return result
}

// Доступные гирлянды: обычная первой, затем из открытых подарков
export function unlockedGarlands(opened: readonly number[]): GarlandMode[] {
  const result: GarlandMode[] = [DEFAULT_GARLAND]
  for (const d of openedSorted(opened)) {
    const gift = GIFTS[d]
    if (gift && gift.kind === 'garland') result.push(gift.garland)
  }
  return result
}

// Наряд по id, неизвестный id даёт наряд по умолчанию
export function outfitById(id: string | undefined): Outfit {
  if (id === undefined || id === DEFAULT_OUTFIT.id) return DEFAULT_OUTFIT
  for (const gift of GIFTS) {
    if (gift.kind === 'outfit' && gift.outfit.id === id) return gift.outfit
  }
  return DEFAULT_OUTFIT
}
