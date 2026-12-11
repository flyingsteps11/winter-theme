// Талисман: маленькое тёплое существо-искорка в вязаном шарфе цвета авроры.
// Пиксель-арт из полублоков: каждая ячейка терминала = 2 пикселя по вертикали.
// Чистые функции: без импортов, ввода-вывода, Date и Math.random.

export type BuddyMood = 'idle' | 'working' | 'done' | 'oops'
export type Run = { text: string; color?: string; backgroundColor?: string }
export type BuddySize = 'mini' | 'big'

// Размер ячейки в символах (ширина x высота). Не меняется ни при каком состоянии.
export const BUDDY_COLUMNS: Record<BuddySize, number> = { mini: 16, big: 30 }
export const BUDDY_ROWS: Record<BuddySize, number> = { mini: 7, big: 12 }

// ---------------------------------------------------------------------------
// Типы и палитры
// ---------------------------------------------------------------------------

type Px = string | null // цвет пикселя или null (прозрачный)
type Grid = Px[][]
// Штамп: [x, y, строки]. Символ '.' или ' ' = прозрачно, остальные берутся из палитры.
type Stamp = [number, number, string[]]
type Pal = Record<string, string>

type Art = {
  w: number // ширина в пикселях
  h: number // высота спрайта в пикселях (без гирлянды)
  top: number // отступ спрайта сверху (место под гирлянду)
  dy: number // сдвиг спрайта вниз в обычных состояниях
  doneDy: number // сдвиг "на земле" в состоянии done (прыжок = на 1 выше)
  mask: string[] // силуэт тела: '#' = тело, обводка считается автоматически
  hl: Stamp[] // блик на теле
  scarf: Stamp[] // полоса шарфа вокруг шеи
  tail: { normal: Stamp[]; droop: Stamp[] } // свисающий конец шарфа
  legs: { normal: Stamp[]; done: Stamp[] }
  rays: { normal: Stamp[]; arms: Stamp[] } // R и Q - два набора лучей (для мерцания)
  face: { idle: Stamp[]; blink: Stamp[]; up: Stamp[]; work: Stamp[]; happy: Stamp[]; sad: Stamp[] }
  bulbX: number[] // левый край каждой лампочки
  bulbS: number // сторона лампочки в пикселях
}

const BULB_LIT = ['#f2c230', '#e23a4a', '#36d07a', '#4a86f0']
const BULB_OFF = '#5d6f85'
const WIRE = '#7a8aa0'

// Обычная палитра. Ключи: O обводка, B тело, H блик, E глаза, S/s шарф и его тень,
// L нога, F ступня, M рот, G искра в глазу, K румянец, T слеза, R/Q лучи, W провод.
const PAL_BASE: Pal = {
  O: '#b85c3e', B: '#d97757', H: '#f0a98a', E: '#2a1a14',
  S: '#29c7d6', s: '#1b8f9c', L: '#b85c3e', F: '#8f4630',
  M: '#8a3f2a', G: '#fff1e6', K: '#ee8a7e', T: '#8fd3f4', W: WIRE,
}
// Приглушённая (обесцвеченная) палитра для oops.
const PAL_DIM: Pal = {
  O: '#7d655d', B: '#a98c82', H: '#bfa69d', E: '#2a1a14',
  S: '#4f98a0', s: '#3b7279', L: '#7d655d', F: '#5e4a44',
  M: '#5e4a44', G: '#d9cbc4', K: '#a98c82', T: '#8fd3f4', W: WIRE,
}

function palette(mood: BuddyMood, frame: number): Pal {
  const p: Pal = mood === 'oops' ? { ...PAL_DIM } : { ...PAL_BASE }
  if (mood === 'oops') {
    p.R = '#8f7a72'
    p.Q = '#8f7a72'
  } else if (mood === 'done') {
    p.R = '#ffd27a'
    p.Q = '#ffd27a'
  } else if (mood === 'working') {
    // медленное мерцание: два оттенка лучей меняются местами каждый кадр
    const odd = mod(frame, 2) === 1
    p.R = odd ? '#f9d08a' : '#f2a65a'
    p.Q = odd ? '#f2a65a' : '#f9d08a'
  } else {
    p.R = '#f2a65a'
    p.Q = '#f2a65a'
  }
  return p
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

// ---------------------------------------------------------------------------
// MINI: 16 x 14 пикселей (гирлянда 2 строки + спрайт 12 строк)
// ---------------------------------------------------------------------------

const MINI: Art = {
  w: 16, h: 12, top: 2, dy: 0, doneDy: 1,
  mask: [
    '................',
    '.....######.....',
    '....########....',
    '...##########...',
    '...##########...',
    '...##########...',
    '...##########...',
    '...##########...',
    '....########....',
    '.....######.....',
    '................',
    '................',
  ],
  hl: [[5, 2, ['HH']], [4, 3, ['HH']]],
  scarf: [
    [3, 6, ['SSSSSSSSSS']],
    [3, 7, ['ssssssssss']],
  ],
  tail: {
    normal: [[11, 8, ['SS', 'Ss', '.s']]],
    droop: [[11, 8, ['SS']], [12, 9, ['ss']], [13, 10, ['s', 's']]],
  },
  legs: {
    normal: [
      [5, 10, ['L']], [10, 10, ['L']],
      [4, 11, ['FF']], [10, 11, ['FF']],
    ],
    done: [[4, 10, ['FF']], [10, 10, ['FF']]],
  },
  rays: {
    normal: [
      [7, 0, ['RR']],
      [2, 1, ['Q.', '.Q']],
      [12, 1, ['.Q', 'Q.']],
      [1, 5, ['RR']],
      [13, 5, ['RR']],
    ],
    // поднятые "руки"-лучи + макушечный луч
    arms: [
      [7, 0, ['RR']],
      [0, 1, ['Q..', '.Q.', '.Q.', '..Q']],
      [13, 1, ['..Q', '.Q.', '.Q.', 'Q..']],
    ],
  },
  face: {
    idle: [[6, 3, ['E', 'E']], [9, 3, ['E', 'E']]],
    blink: [[5, 4, ['EE']], [9, 4, ['EE']]],
    up: [[6, 2, ['E', 'E']], [9, 2, ['E', 'E']]],
    work: [[5, 3, ['OO']], [9, 3, ['OO']], [6, 4, ['E', 'E']], [9, 4, ['E', 'E']]],
    happy: [[4, 3, ['.E.', 'E.E']], [9, 3, ['.E.', 'E.E']]],
    sad: [
      [5, 2, ['.O', 'O.']], [9, 2, ['O.', '.O']],
      [6, 4, ['E', 'E']], [9, 4, ['E', 'E']], [5, 5, ['T']],
    ],
  },
  bulbX: [2, 5, 8, 11, 14],
  bulbS: 1,
}

// ---------------------------------------------------------------------------
// BIG: 30 x 24 пикселя (гирлянда 4 строки + спрайт 20 строк)
// ---------------------------------------------------------------------------

const B0 = '..............................'
const B2 = '...........########...........'
const B3 = '.........############.........'
const B4 = '........##############........'
const B5 = '.......################.......'
const B6 = '......##################......'

const BIG: Art = {
  w: 30, h: 20, top: 4, dy: 2, doneDy: 2,
  mask: [B0, B0, B2, B3, B4, B5, B6, B6, B6, B6, B5, B4, B3, B2, B0, B0, B0, B0, B0, B0],
  hl: [[11, 3, ['HHH']], [9, 4, ['HH']], [8, 5, ['HH']]],
  scarf: [
    [6, 9, ['SSSsSSSsSSSsSSSsSS']],
    [7, 10, ['ssssssssssssssss']],
  ],
  tail: {
    normal: [[21, 11, ['SSS', 'SSS', 'SSs', 'SSs', 'sss', 's.s']]],
    droop: [
      [21, 11, ['SSS', 'SSS']], [22, 13, ['SSs', 'SSs']],
      [23, 15, ['sss', 'sss', 's.s']],
    ],
  },
  legs: {
    normal: [
      [12, 14, ['LL', 'LL']], [16, 14, ['LL', 'LL']],
      [10, 16, ['FFFF', 'FFFF']], [16, 16, ['FFFF', 'FFFF']],
    ],
    done: [
      [12, 14, ['LL', 'LL']], [16, 14, ['LL', 'LL']],
      [10, 16, ['FFFF', 'FFFF']], [16, 16, ['FFFF', 'FFFF']],
    ],
  },
  rays: {
    normal: [
      [14, 0, ['RR', 'RR']],
      [6, 0, ['QQ..', '.QQ.', '..QQ']],
      [20, 0, ['..QQ', '.QQ.', 'QQ..']],
      [3, 7, ['RRR', 'RRR']],
      [24, 7, ['RRR', 'RRR']],
    ],
    arms: [
      [14, 0, ['RR', 'RR']],
      [6, 0, ['QQ..', '.QQ.', '..QQ']],
      [20, 0, ['..QQ', '.QQ.', 'QQ..']],
      [2, 4, ['QQ..', 'QQ..', '.QQ.', '..QQ', '..QQ']],
      [24, 4, ['..QQ', '..QQ', '.QQ.', 'QQ..', 'QQ..']],
    ],
  },
  face: {
    idle: [
      [11, 4, ['GE', 'EE', 'EE']], [17, 4, ['GE', 'EE', 'EE']],
      [13, 7, ['M..M']], [14, 8, ['MM']],
    ],
    blink: [
      [11, 6, ['EE']], [17, 6, ['EE']],
      [13, 7, ['M..M']], [14, 8, ['MM']],
    ],
    up: [
      [11, 3, ['GE', 'EE', 'EE']], [17, 3, ['GE', 'EE', 'EE']],
      [13, 7, ['M..M']], [14, 8, ['MM']],
    ],
    work: [
      [10, 4, ['OOO']], [17, 4, ['OOO']],
      [11, 5, ['GE', 'EE', 'EE']], [17, 5, ['GE', 'EE', 'EE']],
      [14, 8, ['MM']],
    ],
    happy: [
      [10, 4, ['.EE.', 'E..E', 'E..E']], [16, 4, ['.EE.', 'E..E', 'E..E']],
      [13, 7, ['EEEE', '.EE.']],
      [9, 7, ['KK']], [19, 7, ['KK']],
    ],
    sad: [
      [12, 3, ['OO']], [10, 4, ['OO']], [16, 3, ['OO']], [18, 4, ['OO']],
      [11, 5, ['GE', 'EE', 'EE']], [17, 5, ['GE', 'EE', 'EE']],
      [10, 7, ['T', 'T']],
      [14, 7, ['MM']], [13, 8, ['M..M']],
    ],
  },
  bulbX: [2, 5, 8, 11, 14, 17, 20, 23, 26],
  bulbS: 2,
}

const ARTS: Record<BuddySize, Art> = { mini: MINI, big: BIG }

// ---------------------------------------------------------------------------
// Рисование
// ---------------------------------------------------------------------------

function emptyGrid(w: number, h: number): Grid {
  const g: Grid = []
  for (let y = 0; y < h; y++) g.push(new Array<Px>(w).fill(null))
  return g
}

function put(g: Grid, x: number, y: number, c: Px): void {
  const row = g[y]
  if (row !== undefined && x >= 0 && x < row.length) row[x] = c
}

// Накладывает штампы; прозрачные символы пропускаются, неизвестные - тоже.
function stamp(g: Grid, stamps: Stamp[], pal: Pal): void {
  for (const [sx, sy, rows] of stamps) {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j]
      if (row === undefined) continue
      for (let i = 0; i < row.length; i++) {
        const ch = row[i]
        if (ch === undefined || ch === '.' || ch === ' ') continue
        const c = pal[ch]
        if (c) put(g, sx + i, sy + j, c)
      }
    }
  }
}

// Тело из маски: краевые пиксели (есть соседи вне маски по 4 направлениям) = обводка O.
function drawBody(g: Grid, mask: string[], pal: Pal): void {
  const on = (x: number, y: number): boolean => {
    const row = mask[y]
    return row !== undefined && row[x] === '#'
  }
  for (let y = 0; y < mask.length; y++) {
    const mrow = mask[y]
    const grow = g[y]
    if (mrow === undefined || grow === undefined) continue
    for (let x = 0; x < mrow.length; x++) {
      if (mrow[x] !== '#') continue
      const edge = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)
      grow[x] = (edge ? pal.O : pal.B) ?? null
    }
  }
}

function faceKey(mood: BuddyMood, frame: number): keyof Art['face'] {
  if (mood === 'working') return 'work'
  if (mood === 'done') return 'happy'
  if (mood === 'oops') return 'sad'
  const f = mod(frame, 8)
  if (f === 7) return 'blink'
  if (f === 3) return 'up'
  return 'idle'
}

function litCount(mood: BuddyMood, tools: number, bulbs: number): number {
  if (mood === 'done') return bulbs
  if (mood === 'oops') return 0
  const t = Number.isFinite(tools) ? Math.max(0, Math.floor(tools)) : 0
  return Math.min(t, bulbs)
}

function drawGarland(g: Grid, art: Art, lit: number): void {
  for (let x = 0; x < art.w; x++) put(g, x, 0, WIRE)
  for (let i = 0; i < art.bulbX.length; i++) {
    const x0 = art.bulbX[i]
    if (x0 === undefined) continue
    const c = i < lit ? (BULB_LIT[i % BULB_LIT.length] ?? BULB_OFF) : BULB_OFF
    for (let j = 0; j < art.bulbS; j++) {
      for (let k = 0; k < art.bulbS; k++) put(g, x0 + k, 1 + j, c)
    }
  }
}

function buildPixels(mood: BuddyMood, frame: number, tools: number, size: BuddySize): Grid {
  const art = ARTS[size]
  const pal = palette(mood, frame)
  const rows = BUDDY_ROWS[size] * 2

  // спрайт рисуем отдельно, потом переносим в общий холст со сдвигом
  const sp = emptyGrid(art.w, art.h)
  const arms = mood === 'done'
  stamp(sp, arms ? art.rays.arms : art.rays.normal, pal)
  drawBody(sp, art.mask, pal)
  stamp(sp, art.hl, pal)
  stamp(sp, art.scarf, pal)
  stamp(sp, mood === 'oops' ? art.tail.droop : art.tail.normal, pal)
  stamp(sp, mood === 'done' ? art.legs.done : art.legs.normal, pal)
  stamp(sp, art.face[faceKey(mood, frame)], pal)

  // done: лёгкий прыжок (чётный кадр на земле, нечётный на 1 пиксель выше)
  const dy = mood === 'done' ? art.doneDy - mod(frame, 2) : art.dy

  const g = emptyGrid(art.w, rows)
  drawGarland(g, art, litCount(mood, tools, art.bulbX.length))
  for (let y = 0; y < art.h; y++) {
    const srow = sp[y]
    if (srow === undefined) continue
    for (let x = 0; x < art.w; x++) {
      const c = srow[x]
      if (c) put(g, x, art.top + dy + y, c)
    }
  }
  return g
}

// ---------------------------------------------------------------------------
// Пиксели -> ячейки (полублоки) -> слитые Run
// ---------------------------------------------------------------------------

function pixelsToRuns(g: Grid, cols: number, rows: number): Run[][] {
  const out: Run[][] = []
  for (let r = 0; r < rows; r++) {
    const line: Run[] = []
    for (let c = 0; c < cols; c++) {
      const top = g[2 * r]?.[c] ?? null
      const bot = g[2 * r + 1]?.[c] ?? null
      let cell: Run
      if (top && bot) cell = { text: '▀', color: top, backgroundColor: bot }
      else if (top) cell = { text: '▀', color: top }
      else if (bot) cell = { text: '▄', color: bot }
      else cell = { text: ' ' }
      const last = line[line.length - 1]
      if (last && last.color === cell.color && last.backgroundColor === cell.backgroundColor) {
        last.text += cell.text
      } else {
        line.push(cell)
      }
    }
    out.push(line)
  }
  return out
}

export function buddyRows(mood: BuddyMood, frame: number, tools: number, size: BuddySize): Run[][] {
  const pixels = buildPixels(mood, frame, tools, size)
  return pixelsToRuns(pixels, BUDDY_COLUMNS[size], BUDDY_ROWS[size])
}
