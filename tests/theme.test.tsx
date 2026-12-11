import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { sceneSvg } from '../hooks/scene'
import type { SceneMood } from '../hooks/scene'

const BACKDROP = {
  plugin: 'winter-theme',
  component: 'Backdrop',
  surface: 'desktop',
  props: { scene: 'zimniy-priisk', plugin: 'winter-theme', glass: { blur: 16, opacity: 0.72 } },
} as const

function engine(on: On, sets: unknown[], counts: { cleared: number; statuses: unknown[] } = { cleared: 0, statuses: [] }) {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'winter' } }))
  on('theme.set', (_, e) => {
    sets.push(e)
    return { value: { isDrawn: true } } as never
  })
  on('theme.clear', () => {
    counts.cleared++
    return { value: { isDrawn: false, reason: 'cleared' } } as never
  })
  on('ui.status', (_, e) => {
    counts.statuses.push(e)
    return { value: undefined } as never
  })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))
  on('ui.pointer', () => ({}))
}

const start = ($: { session: { start: (a: never) => Promise<unknown> } }) =>
  $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as never)

const ANSWER = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

// Строка состояния пустая: ни одного вызова ui.status с текстом (отсчет живет в облачке)
const texts = (statuses: unknown[]) => statuses.filter(e => (e as { text?: unknown }).text !== undefined)

test('строка состояния: в декабре, в полночь и после /winter on текста нет', async ($, on) => {
  const counts = { cleared: 0, statuses: [] as unknown[] }
  engine(on, [], counts)
  const clock = mock.clock(on, { now: new Date(2026, 11, 31, 23, 59, 0).getTime() })
  mock.store(on)
  await start($)
  expect(texts(counts.statuses)).toEqual([])
  await clock.advance(61 * 1000)
  expect(texts(counts.statuses)).toEqual([])
  await $.command.run({ command: 'winter', args: 'on' } as never)
  await $.command.run({ command: 'winter', args: 'auto' } as never)
  expect(texts(counts.statuses)).toEqual([])
})

test('строка состояния: после /winter on в марте текста нет', async ($, on) => {
  const counts = { cleared: 0, statuses: [] as unknown[] }
  engine(on, [], counts)
  mock.clock(on, { now: new Date(2027, 2, 1, 12).getTime() })
  mock.store(on)
  await start($)
  await $.command.run({ command: 'winter', args: 'on' } as never)
  expect(texts(counts.statuses)).toEqual([])
})

test('в декабре тема включается целиком: цвета, фон, стиль, звук', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on)
  await start($)
  expect(sets.length).toBe(1)
  const look = JSON.stringify(sets[0])
  expect(look).toContain('"scene":"zimniy-priisk"')
  expect(look).toContain('"style"')
  expect(look).toContain('"cues"')
  expect(look).not.toContain('"ambience"')
  expect(look).toContain('Зимний прииск')
})

test('в марте тема молчит', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  mock.clock(on, { now: new Date(2027, 2, 1, 12).getTime() })
  mock.store(on)
  await start($)
  expect(sets.length).toBe(0)
})

test('/winter on включает даже в марте, /winter off выключает и снимает тему', async ($, on) => {
  const sets: unknown[] = []
  const counts = { cleared: 0, statuses: [] as unknown[] }
  engine(on, sets, counts)
  mock.clock(on, { now: new Date(2027, 2, 1, 12).getTime() })
  mock.store(on)
  await start($)
  const onRes = await $.command.run({ command: 'winter', args: 'on' } as never)
  expect(JSON.stringify(onRes)).toContain('включен')
  expect(sets.length).toBe(1)
  const offRes = await $.command.run({ command: 'winter', args: 'off' } as never)
  expect(JSON.stringify(offRes)).toContain('выключен')
  expect(counts.cleared).toBe(1)
})

test('/winter auto возвращает режим по датам: в марте тема не включается', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  mock.clock(on, { now: new Date(2027, 2, 1, 12).getTime() })
  mock.store(on)
  await start($)
  const res = await $.command.run({ command: 'winter', args: 'auto' } as never)
  expect(JSON.stringify(res)).toContain('не сезон')
  expect(sets.length).toBe(0)
})

test('/winter без аргумента показывает справку со словом про сияние и ничего не меняет', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on)
  await start($)
  const res = JSON.stringify(await $.command.run({ command: 'winter', args: '' } as never))
  expect(res).toContain('/winter on')
  expect(res).toContain('/winter glow on')
  expect(res).toContain('/winter glow off')
  expect(sets.length).toBe(1)
})

test('/winter help тоже показывает справку', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on)
  await start($)
  const res = JSON.stringify(await $.command.run({ command: 'winter', args: 'help' } as never))
  expect(res).toContain('/winter glow on')
})

test('/winter glow on и off: ответы и подсказка без аргумента', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on)
  await start($)
  const a = JSON.stringify(await $.command.run({ command: 'winter', args: 'glow on' } as never))
  expect(a).toContain('включен')
  const b = JSON.stringify(await $.command.run({ command: 'winter', args: 'glow off' } as never))
  expect(b).toContain('выключено')
  const c = JSON.stringify(await $.command.run({ command: 'winter', args: 'glow' } as never))
  expect(c).toContain('/winter glow on')
  expect(sets.length).toBe(1)
})

test('фон без сияния на GPU: без снега; работа даёт яркое сияние, ответ одну волну без салюта, потом покой', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on, { glow: 'off' })
  await start($)
  const ui = await $.ui.mount(BACKDROP)
  const svgOf = async () => JSON.stringify(await ui.find({ type: 'Svg' }))

  const idle = await svgOf()
  expect(idle).toContain('class=\\"aura\\"')
  expect(idle).toContain('xMinYMax slice')
  expect(idle).not.toContain('fl s')
  expect(idle).not.toMatch(/snow|flake/i)
  expect(idle).not.toContain('class=\\"aura aur-w\\"')
  expect(idle).not.toContain('class=\\"wave\\"')
  expect(idle).not.toContain('class=\\"boom\\"')

  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  const working = await svgOf()
  expect(working).toContain('class=\\"aura aur-w\\"')
  expect(working).not.toContain('class=\\"boom\\"')

  await $.turn.complete(ANSWER)
  await clock.settle()
  const done = await svgOf()
  expect(done).toContain('class=\\"wave\\"')
  expect(done).not.toContain('class=\\"boom\\"')
  expect(done).not.toContain('class=\\"aura aur-w\\"')

  await clock.advance(4000)
  expect(await svgOf()).toContain('class=\\"wave\\"')
  await clock.advance(1000)
  const calm = await svgOf()
  expect(calm).not.toContain('class=\\"wave\\"')
  expect(calm).not.toContain('class=\\"boom\\"')
  await ui.unmount()
})

test('прерванная задача возвращает фон в покой, без волны', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on)
  await start($)
  const ui = await $.ui.mount(BACKDROP)
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  await $.turn.complete({ ...ANSWER, isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  const svg = JSON.stringify(await ui.find({ type: 'Svg' }))
  expect(svg).not.toContain('class=\\"aura aur-w\\"')
  expect(svg).not.toContain('class=\\"wave\\"')
  await ui.unmount()
})

test('задача субагента не меняет фон', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on)
  await start($)
  const ui = await $.ui.mount(BACKDROP)
  await $.turn.start({ text: 'sub', turnId: 's', agentId: 'a1' } as never)
  await clock.settle()
  expect(JSON.stringify(await ui.find({ type: 'Svg' }))).not.toContain('class=\\"aura aur-w\\"')
  await ui.unmount()
})

test('луна над сиянием: луна рисуется после сияния и до холмов', () => {
  const svg = sceneSvg('idle', null)
  const aurora = svg.indexOf('class="aura"')
  const moon = svg.indexOf('class="moon"')
  const hill = svg.indexOf('class="hill"')
  expect(aurora).toBeGreaterThan(0)
  expect(moon).toBeGreaterThan(aurora)
  expect(hill).toBeGreaterThan(moon)
})

test('тема не пересылается каждый час', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on)
  await start($)
  await clock.advance(3 * 60 * 60 * 1000)
  expect(sets.length).toBe(1)
})

test('в полночь на Новый год салют на 20 секунд', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: new Date(2026, 11, 31, 23, 59, 0).getTime() })
  mock.store(on)
  await start($)
  const ui = await $.ui.mount(BACKDROP)
  const svgOf = async () => JSON.stringify(await ui.find({ type: 'Svg' }))
  expect(await svgOf()).not.toContain('class=\\"boom\\"')
  await clock.advance(61 * 1000)
  const night = await svgOf()
  expect(night).toContain('class=\\"boom\\"')
  expect(night).toContain('class=\\"aura aur-m\\"')
  await clock.advance(21 * 1000)
  expect(await svgOf()).not.toContain('class=\\"boom\\"')
  await ui.unmount()
})

test('искры от клика рисуются в месте клика, мягким бликом', () => {
  const svg = sceneSvg('idle', { x: 0.5, y: 0.25, n: 1 })
  expect(svg).toContain('translate(800 250)')
  expect(svg).toContain('class="sp"')
  expect(sceneSvg('idle', null)).not.toContain('class="sp"')
})

test('фон чистый: без картинок и ссылок наружу, меньше 50000 знаков в каждом настроении', () => {
  for (const mood of ['idle', 'working', 'done', 'midnight'] as SceneMood[]) {
    for (const spark of [null, { x: 0.1, y: 0.1, n: 3 }]) {
      const svg = sceneSvg(mood, spark)
      expect(svg.length).toBeLessThan(50000)
      expect(svg).not.toMatch(/<image|data:|href|@import|@font-face|\\|<!--|foreignObject|feImage/)
    }
  }
})

test('со снеговиками (9 шаров) фон остается чистым вектором и короче 50000 знаков при любом настроении', () => {
  for (const mood of ['idle', 'working', 'done', 'midnight', 'snowball'] as SceneMood[]) {
    for (const fresh of [false, true]) {
      const svg = sceneSvg(mood, { x: 0.1, y: 0.1, n: 3 }, { balls: 9, fresh, scarf: '#d9a520' })
      expect(svg.length).toBeLessThan(50000)
      expect(svg).not.toMatch(/<image|data:|href|@import|@font-face|\\|<!--|foreignObject|feImage/)
    }
  }
  // снеговики стоят в обычных настроениях по трем группам с этапами
  const svg = sceneSvg('idle', null, { balls: 5, fresh: false })
  expect(svg).toContain('class="sm sm1" data-stage="3"')
  expect(svg).toContain('class="sm sm2" data-stage="2"')
  expect(svg).not.toContain('class="sm sm3"')
  expect(sceneSvg('idle', null)).not.toContain('class="sm ')
})

test('салют только в полночь: в остальных настроениях его нет', () => {
  for (const mood of ['idle', 'working', 'done'] as SceneMood[]) {
    expect(sceneSvg(mood, null)).not.toContain('class="boom"')
  }
  expect(sceneSvg('midnight', null)).toContain('class="boom"')
  expect(sceneSvg('done', null)).toContain('class="wave"')
  expect(sceneSvg('working', null)).toContain('class="aura aur-w"')
})

// ---------- сияние на видеокарте (/winter glow) ----------
const GLOW_PROPS = { ...BACKDROP.props, overrideColorScheme: 'dark' as const }

async function glowTree(ui: { find: (q: { type: string }) => Promise<unknown> }) {
  return JSON.stringify(await ui.find({ type: 'Shader' }))
}

// шейдер объявляет ровно три значения; талисмана в нем нет
const THREE = ['energy', 'pulse', 'day']
const CALM = { energy: 0, pulse: 0, day: 0 }

async function valuesOf(ui: { find: (q: { type: string }) => Promise<unknown> }) {
  const node = JSON.parse(await glowTree(ui)) as { props: { module: string; values: Record<string, number> } }
  expect(node.props.module).toContain('aurora.ts')
  return node.props.values
}

type TestBody = Extract<Parameters<typeof test>[1], (...args: any) => any>
async function december($: Parameters<TestBody>[0], on: On, now = new Date(2026, 11, 11, 12)) {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: now.getTime() })
  mock.store(on)
  await start($)
  return clock
}

test('сияние включено по умолчанию: шейдер над Svg, схема неизвестна считается темной', async ($, on) => {
  await december($, on)
  const ui = await $.ui.mount(BACKDROP)
  expect(await ui.find({ type: 'Svg' })).toBeTruthy()
  const values = await valuesOf(ui)
  expect(Object.keys(values).sort()).toEqual([...THREE].sort())
  expect(values).toEqual(CALM)
  await ui.unmount()
})

test('значения шейдера по настроению: сияние меняется, значений только три: energy, pulse, day', async ($, on) => {
  const clock = await december($, on)
  const ui = await $.ui.mount(BACKDROP)

  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  expect(await valuesOf(ui)).toEqual({ ...CALM, energy: 1 })

  for (let i = 0; i < 7; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  await clock.settle()
  expect(await valuesOf(ui)).toEqual({ ...CALM, energy: 1 })

  await $.turn.complete(ANSWER)
  await clock.settle()
  expect(await valuesOf(ui)).toEqual({ ...CALM, pulse: 1 })

  await clock.advance(5000)
  expect(await valuesOf(ui)).toEqual(CALM)

  await $.turn.start({ text: 'y', turnId: 't2' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ ...ANSWER, isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  expect(await valuesOf(ui)).toEqual(CALM)
  await ui.unmount()
})

test('светлая схема: day 1', async ($, on) => {
  await december($, on)
  const ui = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, overrideColorScheme: 'light' } })
  expect(await valuesOf(ui)).toEqual({ ...CALM, day: 1 })
  await ui.unmount()
})

test('задачи субагентов не трогают значения шейдера', async ($, on) => {
  const clock = await december($, on)
  const ui = await $.ui.mount(BACKDROP)
  await $.turn.start({ text: 'sub', turnId: 's', agentId: 'a1' } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' } as never)
  await clock.settle()
  expect(await valuesOf(ui)).toEqual(CALM)
  await ui.unmount()
})

test('сияние в полночь: energy 1', async ($, on) => {
  const clock = await december($, on, new Date(2026, 11, 31, 23, 59, 0))
  const ui = await $.ui.mount(BACKDROP)
  await clock.advance(61 * 1000)
  expect((await valuesOf(ui)).energy).toBe(1)
  await ui.unmount()
})

test('/winter glow off возвращает один Svg, /winter glow on снова шейдер', async ($, on) => {
  await december($, on)
  await $.command.run({ command: 'winter', args: 'glow off' } as never)
  const off = await $.ui.mount(BACKDROP)
  expect(await off.find({ type: 'Shader' })).toBeFalsy()
  expect(await off.find({ type: 'Svg' })).toBeTruthy()
  await off.unmount()
  await $.command.run({ command: 'winter', args: 'glow on' } as never)
  const back = await $.ui.mount(BACKDROP)
  expect(await back.find({ type: 'Shader' })).toBeTruthy()
  await back.unmount()
})

test('в сохраненном glow только off выключает: любое другое значение это включено', async ($, on) => {
  engine(on, [])
  mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on, { glow: 'on' })
  await start($)
  const ui = await $.ui.mount(BACKDROP)
  expect(await ui.find({ type: 'Shader' })).toBeTruthy()
  await ui.unmount()
})

test('чужой фон не трогает', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Box } = $.ui.resolve(e)
    return <Box />
  })
  const ui = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, plugin: 'other', scene: 'x' } })
  expect(await ui.find({ type: 'Svg' })).toBeFalsy()
  expect(await ui.find({ type: 'Shader' })).toBeFalsy()
  await ui.unmount()
})

// ---------- с сиянием на GPU рисунок фона не перезагружается по ходу задачи ----------
async function distinctSources(ui: { find: (q: { type: string }) => Promise<unknown> }, seen: Set<string>) {
  const node = (await ui.find({ type: 'Svg' })) as { props?: { source?: string } } | undefined
  seen.add(node?.props?.source ?? '')
}

test('сияние на GPU: рисунок один и тот же в покое, при работе и после ответа; настроение только в значениях шейдера', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on)
  await start($)
  const ui = await $.ui.mount(BACKDROP)
  const seen = new Set<string>()
  await distinctSources(ui, seen)
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  await distinctSources(ui, seen)
  const working = JSON.parse(JSON.stringify(await ui.find({ type: 'Shader' }))) as { props: { values: Record<string, number> } }
  expect(working.props.values).toEqual({ energy: 1, pulse: 0, day: 0 })
  for (let i = 0; i < 3; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  await clock.settle()
  await distinctSources(ui, seen)
  await $.turn.complete(ANSWER)
  await clock.settle()
  await distinctSources(ui, seen)
  const done = JSON.parse(JSON.stringify(await ui.find({ type: 'Shader' }))) as { props: { values: Record<string, number> } }
  expect(done.props.values).toEqual({ energy: 0, pulse: 1, day: 0 })
  await clock.advance(5000)
  await distinctSources(ui, seen)
  // до ответа и после новой игрушки на елке: не больше двух разных рисунков
  expect(seen.size).toBeLessThanOrEqual(2)
  const only = [...seen].join('')
  expect(only).not.toContain('class="aura aur-w"')
  expect(only).not.toContain('class="wave"')
  // занавесы и отражение спокойные: без анимации дыхания
  expect([...seen].every(x => !x.includes('@keyframes b1') && !x.includes('class="rf"'))).toBe(true)
  await ui.unmount()
})

test('сияние на GPU: прерванная задача не меняет рисунок ни разу; при полной елке ответ тоже', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on, { tree: 30 })
  await start($)
  const ui = await $.ui.mount(BACKDROP)
  const seen = new Set<string>()
  await distinctSources(ui, seen)
  await $.turn.start({ text: 'x', turnId: 't' })
  await $.turn.complete({ ...ANSWER, isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  await distinctSources(ui, seen)
  await $.turn.start({ text: 'y', turnId: 't2' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete(ANSWER)
  await clock.settle()
  await distinctSources(ui, seen)
  await clock.advance(6000)
  await distinctSources(ui, seen)
  expect(seen.size).toBe(1)
  await ui.unmount()
})

test('без сияния на GPU настроения остаются в рисунке: работа, волна, покой', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)
  const clock = mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on, { glow: 'off' })
  await start($)
  const ui = await $.ui.mount(BACKDROP)
  const seen = new Set<string>()
  await distinctSources(ui, seen)
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  await distinctSources(ui, seen)
  await $.turn.complete(ANSWER)
  await clock.settle()
  await distinctSources(ui, seen)
  await clock.advance(6000)
  await distinctSources(ui, seen)
  expect(seen.size).toBeGreaterThanOrEqual(3)
  expect([...seen].join('')).toContain('@keyframes b1')
  await ui.unmount()
})

test('сцена: спокойный вариант без дыхания занавесов, обычный с ним', () => {
  const calm = sceneSvg('idle', null, { balls: 0, fresh: false, calm: true })
  const live = sceneSvg('idle', null)
  expect(calm).not.toContain('@keyframes b1')
  expect(calm).not.toContain('class="rf"')
  expect(calm).not.toContain('class="cu')
  expect(live).toContain('@keyframes b1')
  expect(live).toContain('class="rf"')
  expect(calm.length).toBeLessThan(live.length)
  // остальное то же: звезды, луна, лес, избушка
  for (const mark of ['class="moon"', 'class="hill"', 'class="near"', 'class="log"']) expect(calm).toContain(mark)
})

test('звезд мерцает не больше 16, остальные неподвижны', () => {
  const svg = sceneSvg('idle', null)
  expect((svg.match(/class="st tw /g) ?? []).length).toBe(16)
  expect(svg).toContain('class="sq"')
})

test('сцена стала короче: в любом настроении с 9 шарами и елкой не больше 38000 знаков', () => {
  for (const mood of ['idle', 'working', 'done', 'midnight', 'snowball'] as SceneMood[]) {
    const svg = sceneSvg(mood, null, { balls: 9, fresh: true, scarf: '#d9a520', tree: { count: 24, fresh: true } })
    expect(svg.length).toBeLessThan(38000)
  }
})
