import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { buddySvg as drawSvg } from '../hooks/buddy-svg'
import type { BuddyAct } from '../hooks/buddy-svg'
import { DEFAULT_OUTFIT, GIFTS, unlockedGarlands, unlockedOutfits } from '../hooks/gifts'
import {
  CLICK_PHRASES,
  DONE_PHRASES,
  IDLE_PHRASES,
  OOPS_PHRASES,
  SNOWBALL_PHRASES,
  workingPhrase,
} from '../hooks/phrases'
import { actForPress, bandLayout, parseOpened, parseSnowmen, todayGift } from '../hooks/register'

const BASE = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, scroll: { offset: 0, bodyRows: 10 }, view: {} }
const ABOVE = { plugin: 'winter-theme', component: 'AbovePrompt', surface: 'desktop', props: { ...BASE, bodyColumns: 140 } } as const
const BACKDROP = {
  plugin: 'winter-theme',
  component: 'Backdrop',
  surface: 'desktop',
  props: { scene: 'zimniy-priisk', plugin: 'winter-theme', glass: { blur: 16, opacity: 0.72 } },
} as const
const ANSWER = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

type TestBody = Extract<Parameters<typeof test>[1], (...args: any) => any>
type Dollar = Parameters<TestBody>[0]
type Shown = {
  find: (q: { type?: string; key?: string }) => Promise<unknown>
  findAll: (q: { type?: string; key?: string }) => Promise<readonly unknown[]>
  press: (t: { key: string }) => Promise<unknown>
}

function engine(on: On, sets: unknown[] = []) {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'winter' } }))
  on('theme.set', (_, e) => {
    sets.push(e)
    return { value: { isDrawn: true } } as never
  })
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'cleared' } }) as never)
  on('ui.status', () => ({ value: undefined }) as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))
  on('ui.render', ($, e) => {
    const { Box } = $.ui.resolve(e)
    return <Box />
  })
}

async function setup($: Dollar, on: On, opts: { now?: Date; store?: Record<string, unknown>; sets?: unknown[] } = {}) {
  engine(on, opts.sets)
  const clock = mock.clock(on, { now: (opts.now ?? new Date(2026, 11, 11, 12)).getTime() })
  // calendar: 2 - хранилище уже по новым правилам календаря, одноразовый сброс не нужен
  mock.store(on, { calendar: 2, ...opts.store })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  return clock
}

const textOf = async (ui: Shown, key: string) => ((await ui.find({ key })) as { text?: string } | undefined)?.text
const has = async (ui: Shown, key: string) => (await ui.find({ key })) !== undefined

async function mascot(ui: Shown): Promise<string> {
  const all = (await ui.findAll({ type: 'Svg' })) as { props?: { source?: string; alt?: string } }[]
  return all.find(n => String(n.props?.alt ?? '').startsWith('Талисман'))?.props?.source ?? ''
}

function svg(act: BuddyAct, nonce: number, extra: Partial<Parameters<typeof drawSvg>[0]> = {}) {
  return drawSvg({ mood: 'idle', tools: 0, outfit: DEFAULT_OUTFIT, garland: 'color', act, nonce, ...extra })
}

const backdropSvg = async (ui: Shown) => JSON.stringify(await ui.find({ type: 'Svg' }))

// ---------- нажатия на Клодика ----------
test('нажатия на Клодика: волна, прыжок, волна, прыжок, пятое особое; фон не трогается', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  const before = await backdropSvg(back)
  expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(actForPress)).toEqual([
    'wave', 'jump', 'wave', 'jump', 'sneeze', 'wave', 'jump', 'wave', 'jump', 'hatoff', 'wave',
  ])
  for (let n = 1; n <= 10; n++) {
    await ui.press({ key: 'buddy' })
    // тепло растет от частых нажатий: 3 нажатия подряд дают 1, 8 дают 2
    expect(await mascot(ui)).toBe(svg(actForPress(n), n, { warmth: n >= 8 ? 2 : n >= 3 ? 1 : 0 }))
    expect(await backdropSvg(back)).toBe(before)
    await clock.advance(2100)
  }
  await back.unmount()
  await ui.unmount()
})

test('действие кончается по времени и возвращается в обычную позу', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await ui.press({ key: 'buddy' })
  expect(await mascot(ui)).toBe(svg('wave', 1))
  await clock.advance(1700)
  expect(await mascot(ui)).toBe(svg('wave', 1))
  await clock.advance(200)
  expect(await mascot(ui)).toBe(svg('none', 0))
  await ui.press({ key: 'buddy' })
  expect(await mascot(ui)).toBe(svg('jump', 2))
  await clock.advance(1100)
  expect(await mascot(ui)).toBe(svg('jump', 2))
  await clock.advance(200)
  expect(await mascot(ui)).toBe(svg('none', 0))
  await ui.unmount()
})

test('два быстрых нажатия: второе перезапускает действие с новым nonce', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await ui.press({ key: 'buddy' })
  await clock.advance(500)
  await ui.press({ key: 'buddy' })
  expect(await mascot(ui)).toBe(svg('jump', 2))
  expect(svg('jump', 2)).not.toBe(svg('jump', 1))
  await clock.advance(1100)
  expect(await mascot(ui)).toBe(svg('jump', 2))
  await clock.advance(200)
  expect(await mascot(ui)).toBe(svg('none', 0))
  await ui.unmount()
})

// ---------- облачко ----------
test('облачко: отсчет по умолчанию, реплика на клик, потом снова отсчет', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  expect(await textOf(ui, 'bubble')).toBe('До Нового года 21 день')
  await ui.press({ key: 'buddy' })
  expect(CLICK_PHRASES).toContain((await textOf(ui, 'bubble')) ?? '')
  await clock.advance(3900)
  expect(CLICK_PHRASES).toContain((await textOf(ui, 'bubble')) ?? '')
  await clock.advance(200)
  expect(await textOf(ui, 'bubble')).toBe('До Нового года 21 день')
  await ui.unmount()
})

test('облачко во время задачи: строка о работе обновляется раз в 5 секунд, потом реплика о результате', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  expect(await textOf(ui, 'bubble')).toBe(workingPhrase(0, 0))
  for (let i = 0; i < 3; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  await clock.settle()
  expect(await textOf(ui, 'bubble')).toBe(workingPhrase(3, 0))
  await clock.advance(5000)
  expect(await textOf(ui, 'bubble')).toBe(workingPhrase(3, 5))
  await clock.advance(5000)
  expect(await textOf(ui, 'bubble')).toBe(workingPhrase(3, 10))

  await $.turn.complete(ANSWER)
  await clock.settle()
  expect(DONE_PHRASES).toContain((await textOf(ui, 'bubble')) ?? '')
  await clock.advance(4400)
  expect(DONE_PHRASES).toContain((await textOf(ui, 'bubble')) ?? '')
  await clock.advance(200)
  expect(await textOf(ui, 'bubble')).toBe('До Нового года 21 день')
  // таймер работы после задачи не живет: строка не возвращается
  await clock.advance(20000)
  expect(await textOf(ui, 'bubble')).toBe('До Нового года 21 день')
  await ui.unmount()
})

test('облачко после прерванной задачи: утешение, потом отсчет', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'x', turnId: 't' })
  await $.turn.complete({ ...ANSWER, isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  expect(OOPS_PHRASES).toContain((await textOf(ui, 'bubble')) ?? '')
  await clock.advance(4600)
  expect(await textOf(ui, 'bubble')).toBe('До Нового года 21 день')
  await ui.unmount()
})

test('нажатие на облачко: реплика покоя на 8 секунд', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await ui.press({ key: 'bubble' })
  expect(IDLE_PHRASES).toContain((await textOf(ui, 'bubble')) ?? '')
  await clock.advance(7900)
  expect(IDLE_PHRASES).toContain((await textOf(ui, 'bubble')) ?? '')
  await clock.advance(200)
  expect(await textOf(ui, 'bubble')).toBe('До Нового года 21 день')
  await ui.unmount()
})

test('задачи субагентов не запускают строку о работе', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'sub', turnId: 's', agentId: 'a1' } as never)
  await clock.advance(6000)
  expect(await textOf(ui, 'bubble')).toBe('До Нового года 21 день')
  await ui.unmount()
})

// ---------- панель ----------
test('панель: ❄ открывает и закрывает ряд кнопок', async ($, on) => {
  await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  for (const k of ['glow', 'salute', 'wave', 'outfit', 'garland', 'sound']) expect(await has(ui, k)).toBe(false)
  await ui.press({ key: 'controls' })
  for (const k of ['glow', 'salute', 'wave', 'outfit', 'garland', 'sound']) expect(await has(ui, k)).toBe(true)
  await ui.press({ key: 'controls' })
  expect(await has(ui, 'glow')).toBe(false)
  await ui.unmount()
})

test('«Сияние» переключает шейдер и подпись, как /winter glow', async ($, on) => {
  await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  await ui.press({ key: 'controls' })
  expect(await textOf(ui, 'glow')).toBe('Сияние: вкл')
  expect(await back.find({ type: 'Shader' })).toBeTruthy()
  await ui.press({ key: 'glow' })
  expect(await textOf(ui, 'glow')).toBe('Сияние: выкл')
  expect(await back.find({ type: 'Shader' })).toBeFalsy()
  // команда видит то же значение
  await $.command.run({ command: 'winter', args: 'glow on' } as never)
  expect(await textOf(ui, 'glow')).toBe('Сияние: вкл')
  await ui.press({ key: 'glow' })
  expect(await back.find({ type: 'Shader' })).toBeFalsy()
  await back.unmount()
  await ui.unmount()
})

test('«Салют» и «Волна» ставят сцену на время; пока идет одна, вторая игнорируется', async ($, on) => {
  const clock = await setup($, on, { store: { glow: 'off' } })
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  await ui.press({ key: 'controls' })
  await ui.press({ key: 'salute' })
  let s = await backdropSvg(back)
  expect(s).toContain('class=\\"aura aur-m\\"')
  expect(s).toContain('class=\\"boom\\"')
  await ui.press({ key: 'wave' })
  expect(await backdropSvg(back)).not.toContain('class=\\"wave\\"')
  await clock.advance(6100)
  s = await backdropSvg(back)
  expect(s).not.toContain('class=\\"boom\\"')
  await ui.press({ key: 'wave' })
  expect(await backdropSvg(back)).toContain('class=\\"wave\\"')
  await clock.advance(4600)
  expect(await backdropSvg(back)).not.toContain('class=\\"wave\\"')
  await back.unmount()
  await ui.unmount()
})

test('«Звук» убирает звук из темы и возвращает его', async ($, on) => {
  const sets: unknown[] = []
  await setup($, on, { sets })
  const ui = await $.ui.mount(ABOVE)
  expect(JSON.stringify(sets[0])).toContain('"cues"')
  // фонового звука в теме нет, только сигналы
  expect(JSON.stringify(sets[0])).not.toContain('"ambience"')
  await ui.press({ key: 'controls' })
  expect(await textOf(ui, 'sound')).toBe('Звук: вкл')
  await ui.press({ key: 'sound' })
  expect(await textOf(ui, 'sound')).toBe('Звук: выкл')
  expect(JSON.stringify(sets[sets.length - 1])).not.toContain('"cues"')
  expect(JSON.stringify(sets[sets.length - 1])).toContain('"scene":"zimniy-priisk"')
  await ui.press({ key: 'sound' })
  expect(await textOf(ui, 'sound')).toBe('Звук: вкл')
  expect(JSON.stringify(sets[sets.length - 1])).toContain('"cues"')
  await ui.unmount()
})

// ---------- календарь ----------
const DAY_MS = 24 * 60 * 60 * 1000

test('календарь 11 декабря: ждет один подарок, сегодняшний; пропущенные дни не открываются', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  expect(await has(ui, 'gift')).toBe(true)
  // счетчика рядом с подарком нет: подарок всегда один
  expect(((await ui.find({ key: 'gift' })) as { text?: string }).text ?? '').not.toMatch(/[0-9]/)
  const today = GIFTS[10]
  expect(today?.kind).toBe('garland')
  await ui.press({ key: 'gift' })
  if (today?.kind === 'garland') {
    expect(await mascot(ui)).toBe(svg('gift', 1, { garland: today.garland }))
    expect(await textOf(ui, 'bubble')).toBe(`${today.title}: ${today.note}`)
  }
  // второго подарка в этот день нет, хотя дни 0-9 не открыты
  expect(await has(ui, 'gift')).toBe(false)
  await clock.advance(7100)
  expect(await textOf(ui, 'bubble')).toBe('До Нового года 21 день')
  // наряды пропущенных дней не достались
  expect(unlockedOutfits([10])).toEqual([DEFAULT_OUTFIT])
  await ui.unmount()
})

test('todayGift: только сегодняшний день и только один раз', () => {
  expect(todayGift(10, [])).toBe(10)
  expect(todayGift(10, [0, 1, 2])).toBe(10)
  expect(todayGift(10, [10])).toBe(null)
  expect(todayGift(10, [3, 10])).toBe(null)
  expect(todayGift(null, [])).toBe(null)
})

test('открытый день сохраняется между сессиями; на следующий день ждет следующий подарок', async ($, on) => {
  const clock = await setup($, on)
  let ui = await $.ui.mount(ABOVE)
  await ui.press({ key: 'gift' })
  await clock.advance(8000)
  expect(await has(ui, 'gift')).toBe(false)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  expect(await has(ui, 'gift')).toBe(false)
  await ui.unmount()
  // сутки спустя: 12 декабря, день 11
  await clock.advance(DAY_MS)
  ui = await $.ui.mount(ABOVE)
  expect(await has(ui, 'gift')).toBe(true)
  const next = GIFTS[11]
  await ui.press({ key: 'gift' })
  if (next?.kind === 'phrase') expect(await textOf(ui, 'bubble')).toBe(next.phrase)
  else expect(await textOf(ui, 'bubble')).toBe(`${next?.title}: ${next?.note}`)
  expect(await has(ui, 'gift')).toBe(false)
  await ui.unmount()
})

test('подарок-эффект запускает сцену, подарок-реплика ложится в облачко', async ($, on) => {
  // идем по дням с 1 декабря, по одному подарку в день
  const clock = await setup($, on, { now: new Date(2026, 11, 1, 12), store: { glow: 'off' } })
  const back = await $.ui.mount(BACKDROP)
  const upto = GIFTS.filter(g => g.day <= 10)
  expect(upto.find(g => g.kind === 'effect')).toBeTruthy()
  expect(upto.find(g => g.kind === 'phrase')).toBeTruthy()
  for (const g of upto) {
    const ui = await $.ui.mount(ABOVE)
    expect(await has(ui, 'gift')).toBe(true)
    await ui.press({ key: 'gift' })
    expect(await has(ui, 'gift')).toBe(false)
    if (g.kind === 'phrase') expect(await textOf(ui, 'bubble')).toBe(g.phrase)
    if (g.kind === 'effect') {
      const s = await backdropSvg(back)
      if (g.effect === 'salute') expect(s).toContain('class=\\"boom\\"')
      if (g.effect === 'wave') expect(s).toContain('class=\\"wave\\"')
      if (g.effect === 'star') expect(s).toContain('class=\\"sbx\\"')
    }
    await ui.unmount()
    await clock.advance(DAY_MS)
  }
  await back.unmount()
})

test('смена правил календаря: открытое по старым правилам снимается один раз', async ($, on) => {
  const days = [0, 1, 2, 3]
  const clock = await setup($, on, { store: { calendar: undefined, opened: days, outfit: 'aurora', garland: 'color' } })
  let ui = await $.ui.mount(ABOVE)
  // наряд вернулся к обычному, сегодняшний подарок ждет
  expect(await mascot(ui)).toBe(svg('none', 0))
  expect(await has(ui, 'gift')).toBe(true)
  await ui.press({ key: 'gift' })
  await clock.advance(8000)
  await ui.unmount()
  // второй запуск ничего не сбрасывает
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  ui = await $.ui.mount(ABOVE)
  expect(await has(ui, 'gift')).toBe(false)
  await ui.unmount()
})

test('«Наряд» и «Гирлянда»: пока ничего не открыто, выбирать не из чего', async ($, on) => {
  await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await ui.press({ key: 'controls' })
  await ui.press({ key: 'outfit' })
  expect(await mascot(ui)).toBe(svg('none', 0))
  await ui.press({ key: 'garland' })
  expect(await mascot(ui)).toBe(svg('none', 0))
  await ui.unmount()
})

test('«Наряд» и «Гирлянда» идут по кругу только по открытым и сохраняются', async ($, on) => {
  const days = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  const outfits = unlockedOutfits(days)
  const garlands = unlockedGarlands(days)
  expect(outfits.length).toBeGreaterThan(2)
  expect(garlands.length).toBeGreaterThan(1)
  const clock = await setup($, on, { store: { opened: days, outfit: 'classic', garland: 'color' } })
  const ui = await $.ui.mount(ABOVE)
  await ui.press({ key: 'controls' })
  expect(await mascot(ui)).toBe(svg('none', 0))

  for (let i = 1; i <= outfits.length; i++) {
    await ui.press({ key: 'outfit' })
    expect(await mascot(ui)).toBe(svg('none', 0, { outfit: outfits[i % outfits.length] ?? DEFAULT_OUTFIT }))
  }
  // круг замкнулся на обычном наряде; гирлянды по кругу
  for (let i = 1; i <= garlands.length; i++) {
    await ui.press({ key: 'garland' })
    expect(await mascot(ui)).toBe(svg('none', 0, { garland: garlands[i % garlands.length] ?? 'color' }))
  }
  // выбор переживает новую сессию
  await ui.press({ key: 'outfit' })
  await ui.press({ key: 'garland' })
  const chosen = await mascot(ui)
  expect(chosen).toBe(svg('none', 0, { outfit: outfits[1] ?? DEFAULT_OUTFIT, garland: garlands[1] ?? 'color' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  expect(await mascot(ui)).toBe(chosen)
  await ui.unmount()
})

test('календарь в марте при включенной теме: подарков нет', async ($, on) => {
  await setup($, on, { now: new Date(2027, 2, 1, 12), store: { mode: 'on' } })
  const ui = await $.ui.mount(ABOVE)
  expect(await has(ui, 'buddy')).toBe(true)
  expect(await has(ui, 'gift')).toBe(false)
  await ui.unmount()
})

test('календарь на 15 января: подарков нет', async ($, on) => {
  await setup($, on, { now: new Date(2027, 0, 15, 12), store: { mode: 'on' } })
  const ui = await $.ui.mount(ABOVE)
  expect(await has(ui, 'buddy')).toBe(true)
  expect(await has(ui, 'gift')).toBe(false)
  await ui.unmount()
})

test('испорченные открытые дни считаются пустыми, неверные числа отбрасываются', async ($, on) => {
  expect(parseOpened('мусор')).toEqual([])
  expect(parseOpened({ a: 1 })).toEqual([])
  expect(parseOpened(null)).toEqual([])
  expect(parseOpened([3, 'x', 99, -1, 2.5, 0, 3, null])).toEqual([0, 3])
  await setup($, on, { store: { opened: 'мусор' } })
  const ui = await $.ui.mount(ABOVE)
  expect(await has(ui, 'gift')).toBe(true)
  await ui.unmount()
})

test('частично испорченные данные: верные дни остаются открытыми', async ($, on) => {
  await setup($, on, { store: { opened: [0, 'x', 99, 10] } })
  const ui = await $.ui.mount(ABOVE)
  // сегодняшний день 10 среди верных: подарка уже нет
  expect(await has(ui, 'gift')).toBe(false)
  await ui.unmount()
})

test('сохраненный наряд, которого нет среди открытых, заменяется обычным', async ($, on) => {
  await setup($, on, { store: { outfit: 'crown-nonexistent', garland: 'ice' } })
  const ui = await $.ui.mount(ABOVE)
  expect(await mascot(ui)).toBe(svg('none', 0))
  await ui.unmount()
})

// ---------- снежок и снеговики на фоне ----------
const FINISH = ['Снеговик готов!', 'Второй пошел!', 'Вот и третий!']

// Снеговики на фоне: пары [номер снеговика, этап] в порядке рисования
async function snowmenOf(ui: Shown): Promise<[number, number][]> {
  const src = JSON.stringify(await ui.find({ type: 'Svg' }))
  const out: [number, number][] = []
  for (const m of src.matchAll(/class=\\"sm sm(\d)\\" data-stage=\\"(\d)\\"/g)) out.push([Number(m[1]), Number(m[2])])
  return out
}

// Тают ли снеговики плашки (сброс)
async function bandMelting(ui: Shown): Promise<boolean> {
  const all = (await ui.findAll({ type: 'Svg' })) as { props?: { alt?: string; source?: string } }[]
  const list = all.filter(n => String(n.props?.alt ?? '').startsWith('Снеговик на плашке'))
  return list.length > 0 && list.every(n => String(n.props?.source ?? '').includes('class="melt"'))
}

// Снеговики на плашке: этапы слева направо по alt
async function bandSnowmen(ui: Shown): Promise<number[]> {
  const all = (await ui.findAll({ type: 'Svg' })) as { props?: { alt?: string } }[]
  const out: number[] = []
  for (const n of all) {
    const m = /^Снеговик на плашке \d, этап (\d)$/.exec(String(n.props?.alt ?? ''))
    if (m !== null) out.push(Number(m[1]))
  }
  return out
}

function expectedBand(balls: number): number[] {
  const b = Math.max(0, balls - 9)
  return [0, 1, 2].map(k => Math.max(0, Math.min(3, b - k * 3))).filter(x => x > 0)
}

function expectedSnowmen(balls: number): [number, number][] {
  const out: [number, number][] = []
  for (let k = 0; k < 3; k++) {
    const stage = Math.max(0, Math.min(3, balls - k * 3))
    if (stage > 0) out.push([k + 1, stage])
  }
  return out
}

test('девять нажатий строят трех снеговиков: правый, левый, правый; фон не получает временной сцены', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  expect(await snowmenOf(back)).toEqual([])
  let prev = await backdropSvg(back)
  for (let p = 1; p <= 9; p++) {
    await ui.press({ key: 'snowball' })
    expect(await snowmenOf(back)).toEqual(expectedSnowmen(p))
    const cur = await backdropSvg(back)
    expect(cur).not.toBe(prev)
    prev = cur
    // сцена остается покойной: ни снежка в небе, ни салюта, ни волны, ни яркого сияния
    for (const mark of ['sbx', 'boom', 'wave']) expect(cur).not.toContain(`class=\\"${mark}\\"`)
    expect(cur).toContain('class=\\"aura\\"')
    // бросок в сторону строящегося снеговика: вправо для первого и третьего
    const k = Math.floor((p - 1) / 3)
    expect(await mascot(ui)).toBe(svg('throw', p, { flip: k % 2 === 0 }))
    const line = (await textOf(ui, 'bubble')) ?? ''
    if (p % 3 === 0) expect(line).toBe(FINISH[p / 3 - 1])
    else expect(SNOWBALL_PHRASES).toContain(line)
    await clock.advance(800)
  }
  await back.unmount()
  await ui.unmount()
})

test('самый новый шар появляется с анимацией только рядом с нажатием', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  await ui.press({ key: 'snowball' })
  expect(await backdropSvg(back)).toContain('class=\\"spop\\"')
  // окно появления 2,6 с: задержка 1,5 с, пока летит снежок, плюс сама анимация
  await clock.advance(3000)
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  expect(await backdropSvg(back)).not.toContain('class=\\"spop\\"')
  await back.unmount()
  await ui.unmount()
})

test('нажатие чаще чем раз в 700 мс игнорируется', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  await ui.press({ key: 'snowball' })
  await clock.advance(300)
  await ui.press({ key: 'snowball' })
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(1))
  await clock.advance(450)
  await ui.press({ key: 'snowball' })
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(2))
  await back.unmount()
  await ui.unmount()
})

test('девятнадцатое нажатие убирает всех шестерых, двадцатое начинает лепить заново', async ($, on) => {
  const clock = await setup($, on, { store: { snowmen: 18 } })
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(9))
  expect(await bandSnowmen(ui)).toEqual([3, 3, 3])
  await ui.press({ key: 'snowball' })
  // все шестеро тают одновременно: и на плашке, и на фоне
  expect(await bandSnowmen(ui)).toEqual([3, 3, 3])
  expect(await bandMelting(ui)).toBe(true)
  expect(await backdropSvg(back)).toContain('class=\\"smelt\\"')
  expect(await textOf(ui, 'bubble')).toBe('Начинаем заново!')
  // сброс не запускает сцену снежка на фоне
  expect(await backdropSvg(back)).not.toContain('class=\\"sbx\\"')
  await clock.advance(2100)
  expect(await bandSnowmen(ui)).toEqual([])
  await ui.press({ key: 'snowball' })
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(1))
  expect(await bandSnowmen(ui)).toEqual([])
  await back.unmount()
  await ui.unmount()
})

test('снеговики сохраняются между сессиями; порча в хранилище дает ноль, лишнее обрезается', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  for (let p = 0; p < 4; p++) {
    await ui.press({ key: 'snowball' })
    await clock.advance(800)
  }
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(4))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(4))
  await back.unmount()
  await ui.unmount()

  expect([parseSnowmen('мусор'), parseSnowmen(null), parseSnowmen({}), parseSnowmen(-3), parseSnowmen(4.7), parseSnowmen(99), parseSnowmen(5), parseSnowmen(18), parseSnowmen(12.9)]).toEqual([
    0, 0, 0, 0, 4, 18, 5, 18, 12,
  ])
})

test('испорченное значение snowmen в хранилище: снеговиков нет', async ($, on) => {
  await setup($, on, { store: { snowmen: 'мусор' } })
  const back = await $.ui.mount(BACKDROP)
  expect(await snowmenOf(back)).toEqual([])
  await back.unmount()
})

test('«Снеговики: убрать» есть только когда шары стоят, и сбрасывает счет', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  await ui.press({ key: 'controls' })
  expect(await has(ui, 'snowmen')).toBe(false)
  await ui.press({ key: 'snowball' })
  await clock.advance(800)
  expect(await has(ui, 'snowmen')).toBe(true)
  expect(await textOf(ui, 'snowmen')).toBe('Снеговики: убрать')
  await ui.press({ key: 'snowmen' })
  // счет уже ноль (кнопки нет), а на фоне прежний шар тает
  expect(await has(ui, 'snowmen')).toBe(false)
  expect(await backdropSvg(back)).toContain('class=\\"smelt\\"')
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(1))
  // после сброса новый снеговик начинается с первого шара справа, таяние отменяется
  await ui.press({ key: 'snowball' })
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(1))
  expect(await backdropSvg(back)).not.toContain('class=\\"smelt\\"')
  await back.unmount()
  await ui.unmount()
})

test('шары 10-18 строят снеговиков на плашке слева направо; фон не меняется и не получает сцены', async ($, on) => {
  const clock = await setup($, on, { store: { snowmen: 9 } })
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  const backBefore = await backdropSvg(back)
  expect(await bandSnowmen(ui)).toEqual([])
  for (let p = 10; p <= 18; p++) {
    await ui.press({ key: 'snowball' })
    expect(await bandSnowmen(ui)).toEqual(expectedBand(p))
    // фон тот же, что после девятого шара: ни перерисовки, ни временной сцены
    expect(await backdropSvg(back)).toBe(backBefore)
    expect(await snowmenOf(back)).toEqual(expectedSnowmen(9))
    expect(await mascot(ui)).toBe(svg('throw', p - 9, { flip: false }))
    const line = (await textOf(ui, 'bubble')) ?? ''
    if (p % 3 === 0) expect(line).toBe(['Четвертый, уже на плашке!', 'Пятый готов!', 'Шестой! Полный комплект.'][p / 3 - 4])
    else expect(SNOWBALL_PHRASES).toContain(line)
    await clock.advance(800)
  }
  await back.unmount()
  await ui.unmount()
})

test('снеговики плашки стоят у левого края: слева направо в порядке постройки, у Клодика справа свои кнопки', async ($, on) => {
  await setup($, on, { store: { snowmen: 15 } })
  const ui = await $.ui.mount(ABOVE)
  const all = (await ui.findAll({ type: 'Svg' })) as { props?: { alt?: string } }[]
  const alts = all.map(n => String(n.props?.alt ?? ''))
  const first = alts.findIndex(a => a.startsWith('Снеговик на плашке 1'))
  const second = alts.findIndex(a => a.startsWith('Снеговик на плашке 2'))
  const buddy = alts.findIndex(a => a.startsWith('Талисман'))
  expect(first).toBeGreaterThanOrEqual(0)
  expect(second).toBeGreaterThan(first)
  expect(buddy).toBeGreaterThan(second)
  expect(alts.some(a => a.startsWith('Снеговик на плашке 3'))).toBe(false)
  expect(JSON.stringify(await ui.find({ type: 'Box' }))).toContain('space-between')
  await ui.unmount()
})

test('новый шар плашки появляется с анимацией только рядом с нажатием', async ($, on) => {
  const clock = await setup($, on, { store: { snowmen: 9 } })
  const ui = await $.ui.mount(ABOVE)
  await ui.press({ key: 'snowball' })
  const srcs = async () =>
    ((await ui.findAll({ type: 'Svg' })) as { props?: { alt?: string; source?: string } }[])
      .filter(n => String(n.props?.alt ?? '').startsWith('Снеговик на плашке'))
      .map(n => n.props?.source ?? '')
  expect((await srcs()).join('')).toContain('class="pop"')
  // появление задержано на 1,5 с, пока летит снежок: до начала шар скрыт
  expect((await srcs()).join('')).toContain('1.5s 1 both')
  await clock.advance(3000)
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  expect((await srcs()).join('')).not.toContain('class="pop"')
  await ui.unmount()
})

test('счет до 18 сохраняется; старое значение 9 это три снеговика на фоне и ни одного на плашке', async ($, on) => {
  const clock = await setup($, on, { store: { snowmen: 9 } })
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(9))
  expect(await bandSnowmen(ui)).toEqual([])
  for (let p = 0; p < 5; p++) {
    await ui.press({ key: 'snowball' })
    await clock.advance(800)
  }
  expect(await bandSnowmen(ui)).toEqual(expectedBand(14))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  expect(await bandSnowmen(ui)).toEqual(expectedBand(14))
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(9))
  await back.unmount()
  await ui.unmount()
})

test('значения snowmen больше 18 обрезаются до 18', async ($, on) => {
  await setup($, on, { store: { snowmen: 99 } })
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  expect(await bandSnowmen(ui)).toEqual([3, 3, 3])
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(9))
  await back.unmount()
  await ui.unmount()
})

test('«Снеговики: убрать» убирает и фон, и плашку одним сбросом: тают вместе', async ($, on) => {
  const clock = await setup($, on, { store: { snowmen: 14 } })
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  expect(await bandSnowmen(ui)).toEqual(expectedBand(14))
  await ui.press({ key: 'controls' })
  const before = await backdropSvg(back)
  await ui.press({ key: 'snowmen' })
  // сразу после нажатия оба места показывают прежних снеговиков, уже тающих
  expect(await bandSnowmen(ui)).toEqual(expectedBand(14))
  expect(await bandMelting(ui)).toBe(true)
  expect(await snowmenOf(back)).toEqual(expectedSnowmen(9))
  expect(await backdropSvg(back)).toContain('class=\\"smelt\\"')
  expect(await has(ui, 'snowmen')).toBe(false)
  const melted = await backdropSvg(back)
  expect(melted).not.toBe(before)
  // когда дотаяло, полоса перерисовывается сама и снеговиков в ней нет; фон второй раз не трогается
  await clock.advance(2100)
  expect(await bandSnowmen(ui)).toEqual([])
  expect(await backdropSvg(back)).toBe(melted)
  // при следующей перерисовке фона снеговиков на нем уже нет
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  expect(await snowmenOf(back)).toEqual([])
  await back.unmount()
  await ui.unmount()
})

// ---------- узкая полоса ----------
test('узкая полоса роняет элементы по порядку: облачко, панель, снежок; подарок и Клодик остаются', async ($, on) => {
  await setup($, on)
  const probe = async (cols: number) => {
    const ui = await $.ui.mount({ ...ABOVE, props: { ...ABOVE.props, bodyColumns: cols } })
    const r = {
      bubble: await has(ui, 'bubble'),
      controls: await has(ui, 'controls'),
      snowball: await has(ui, 'snowball'),
      gift: await has(ui, 'gift'),
      buddy: await has(ui, 'buddy'),
    }
    await ui.unmount()
    return r
  }
  // подарок есть, строка облачка 22 знака (24 колонки): 9 + 5 + 5 + 4 + 24 и четыре пробела = 51; без облачка 26; без панели 21; без снежка 15
  expect(await probe(140)).toEqual({ bubble: true, controls: true, snowball: true, gift: true, buddy: true })
  expect(await probe(51)).toEqual({ bubble: true, controls: true, snowball: true, gift: true, buddy: true })
  expect(await probe(50)).toEqual({ bubble: false, controls: true, snowball: true, gift: true, buddy: true })
  expect(await probe(26)).toEqual({ bubble: false, controls: true, snowball: true, gift: true, buddy: true })
  expect(await probe(25)).toEqual({ bubble: false, controls: false, snowball: true, gift: true, buddy: true })
  expect(await probe(21)).toEqual({ bubble: false, controls: false, snowball: true, gift: true, buddy: true })
  expect(await probe(20)).toEqual({ bubble: false, controls: false, snowball: false, gift: true, buddy: true })
  expect(await probe(1)).toEqual({ bubble: false, controls: false, snowball: false, gift: true, buddy: true })
  expect(bandLayout(102, true, true, false, true).group).toBe(true)
  expect(bandLayout(101, true, true, false, true).group).toBe(false)
  expect(bandLayout(82, true, true, false, false).group).toBe(true)
  expect(bandLayout(73, true, false, true)).toEqual({ snowmen: false, bubble: true, controls: true, group: false, snow: true })
  expect(bandLayout(67, false, false, true)).toEqual({ snowmen: false, bubble: true, controls: true, group: false, snow: true })
  expect(bandLayout(66, false, false, true)).toEqual({ snowmen: false, bubble: false, controls: true, group: false, snow: true })
})

test('узкая полоса: снеговики плашки остаются до последнего, облачко уходит раньше', async ($, on) => {
  await setup($, on, { store: { snowmen: 18 } })
  const probe = async (cols: number) => {
    const ui = await $.ui.mount({ ...ABOVE, props: { ...ABOVE.props, bodyColumns: cols } })
    const r = { snowmen: (await bandSnowmen(ui)).length, bubble: await has(ui, 'bubble') }
    await ui.unmount()
    return r
  }
  // подарок есть: облачко (24) и значки 51 колонка, три снеговика добавляют по 8 = 75
  expect(await probe(75)).toEqual({ snowmen: 3, bubble: true })
  expect(await probe(74)).toEqual({ snowmen: 3, bubble: false })
  expect(await probe(50)).toEqual({ snowmen: 3, bubble: false })
  expect(await probe(40)).toEqual({ snowmen: 3, bubble: false })
  // с облачком наибольшей ширины (46): всё вместе 97, на колонку меньше уходит облачко, а не снеговики
  expect(bandLayout(97, true, false, true, false, 3)).toEqual({ snowmen: true, bubble: true, controls: true, group: false, snow: true })
  expect(bandLayout(96, true, false, true, false, 3)).toEqual({ snowmen: true, bubble: false, controls: true, group: false, snow: true })
  expect(bandLayout(80, true, false, true, false, 1)).toEqual({ snowmen: true, bubble: false, controls: true, group: false, snow: true })
  // снеговики уходят последними: талисман 9, подарок 5, три снеговика по 7 и четыре пробела = 39
  expect(bandLayout(39, true, false, true, false, 3)).toEqual({ snowmen: true, bubble: false, controls: false, group: false, snow: false })
  expect(bandLayout(38, true, false, true, false, 3).snowmen).toBe(false)
})

test('открытая панель стоит отдельным рядом: места в основном ряду не занимает и открывается, пока виден значок', async ($, on) => {
  await setup($, on)
  const probe = async (cols: number) => {
    const ui = await $.ui.mount({ ...ABOVE, props: { ...ABOVE.props, bodyColumns: cols } })
    if (await has(ui, 'controls')) await ui.press({ key: 'controls' })
    const r = { bubble: await has(ui, 'bubble'), group: await has(ui, 'glow'), controls: await has(ui, 'controls') }
    if (r.controls) await ui.press({ key: 'controls' }) // панель общая на все отрисовки: закрываем за собой
    await ui.unmount()
    return r
  }
  // подарок есть: основной ряд с облачком 51 колонка, без облачка 26; панель на эти числа не влияет
  expect(await probe(51)).toEqual({ bubble: true, group: true, controls: true })
  expect(await probe(50)).toEqual({ bubble: false, group: true, controls: true })
  expect(await probe(26)).toEqual({ bubble: false, group: true, controls: true })
  expect(await probe(25)).toEqual({ bubble: false, group: false, controls: false })
})

test('панель настроек открывается и когда слеплены все шесть снеговиков; в тесноте снеговики плашки на время уступают ей место', async ($, on) => {
  const clock = await setup($, on, { store: { snowmen: 18 } })
  // широкая полоса: панель и три снеговика помещаются вместе
  const wide = await $.ui.mount({ ...ABOVE, props: { ...ABOVE.props, bodyColumns: 140 } })
  await wide.press({ key: 'controls' })
  expect(await has(wide, 'glow')).toBe(true)
  expect(await has(wide, 'snowmen')).toBe(true)
  expect((await bandSnowmen(wide)).length).toBe(3)
  await wide.press({ key: 'controls' })
  await wide.unmount()
  // узкая полоса: панель открывается, снеговики плашки скрыты, пока она открыта
  const ui = await $.ui.mount({ ...ABOVE, props: { ...ABOVE.props, bodyColumns: 75 } })
  expect((await bandSnowmen(ui)).length).toBe(3)
  await ui.press({ key: 'controls' })
  expect(await has(ui, 'glow')).toBe(true)
  expect(await has(ui, 'snowmen')).toBe(true)
  expect(await has(ui, 'bubble')).toBe(true)
  expect((await bandSnowmen(ui)).length).toBe(0)
  await ui.press({ key: 'controls' })
  expect((await bandSnowmen(ui)).length).toBe(3)
  // сброс из панели по-прежнему работает
  await ui.press({ key: 'controls' })
  await ui.press({ key: 'snowmen' })
  await clock.advance(2100)
  await ui.press({ key: 'controls' })
  expect((await bandSnowmen(ui)).length).toBe(0)
  expect(await has(ui, 'snowmen')).toBe(false)
  await ui.unmount()
})

// ---------- когда полосы нет ----------
test('тема выключена, опрос или терминал: кнопок полосы нет', async ($, on) => {
  await setup($, on)
  const survey = await $.ui.mount({ ...ABOVE, props: { ...ABOVE.props, hasSurvey: true } })
  expect(await survey.find({ type: 'Button' })).toBeFalsy()
  await survey.unmount()
  const term = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect(await term.find({ type: 'Button' })).toBeFalsy()
  await term.unmount()
  await $.command.run({ command: 'winter', args: 'off' } as never)
  const off = await $.ui.mount(ABOVE)
  expect(await off.find({ type: 'Button' })).toBeFalsy()
  await off.unmount()
})

test('нажатия на полосу не рисуют фон заново: настроение сцены остается', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  const before = await backdropSvg(back)
  await ui.press({ key: 'bubble' })
  await ui.press({ key: 'buddy' })
  await ui.press({ key: 'controls' })
  await ui.press({ key: 'outfit' })
  await ui.press({ key: 'garland' })
  await ui.press({ key: 'gift' })
  expect(await backdropSvg(back)).toBe(before)
  await clock.advance(9000)
  expect(await backdropSvg(back)).toBe(before)
  await back.unmount()
  await ui.unmount()
})

test('в полночь на Новый год поздравление в облачке на 20 секунд', async ($, on) => {
  const clock = await setup($, on, { now: new Date(2026, 11, 31, 23, 59, 0) })
  const ui = await $.ui.mount(ABOVE)
  expect(await textOf(ui, 'bubble')).toBe('Сегодня Новый год!')
  await clock.advance(61 * 1000)
  expect(await textOf(ui, 'bubble')).toBe('С Новым годом!')
  await clock.advance(19000)
  expect(await textOf(ui, 'bubble')).toBe('С Новым годом!')
  // после 20 секунд облачко возвращается к обычной подписи дня (1 января она тоже поздравляет)
  await clock.advance(2000)
  expect(await textOf(ui, 'bubble')).toBe('С Новым годом!')
  await ui.unmount()
})
