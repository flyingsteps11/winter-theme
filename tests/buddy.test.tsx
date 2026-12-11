import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { buddyRows } from '../hooks/buddy'
import { buddySvg as drawSvg } from '../hooks/buddy-svg'
import { DEFAULT_OUTFIT } from '../hooks/gifts'
import type { BuddyMood } from '../hooks/buddy'

const BESIDE = {
  plugin: 'winter-theme',
  component: 'BesidePrompt',
  surface: 'terminal',
  props: { maxColumns: 30, floatRows: 0, floatColumns: 0, isWorking: false, view: {} },
} as const

const WELCOME = {
  plugin: 'winter-theme',
  component: 'Welcome',
  surface: 'terminal',
  requestId: 'site:welcome',
  props: { version: '2.1.345', model: 'Opus 5.5', plan: 'Max', cwd: '~', agent: null, isLive: true },
} as const

// Рисунок талисмана в обычном наряде без действия
function buddySvg(mood: BuddyMood, tools: number): string {
  return drawSvg({ mood, tools, outfit: DEFAULT_OUTFIT, garland: 'color', act: 'none', nonce: 0 })
}

const ABOVE = {
  plugin: 'winter-theme',
  component: 'AbovePrompt',
  surface: 'desktop',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 120, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

const BACKDROP = {
  plugin: 'winter-theme',
  component: 'Backdrop',
  surface: 'desktop',
  props: { scene: 'zimniy-priisk', plugin: 'winter-theme', glass: { blur: 16, opacity: 0.72 } },
} as const

const ANSWER = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

const SPARK = { idle: '#e58a66', working: '#ffd27a', done: '#ffd27a', oops: '#8a8f98' } as const
const BULBS = ['#f2c230', '#e23a4a', '#36d07a', '#4a86f0', '#f2c230'] as const
const OFF = '#5d6f85'

function engine(on: On) {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'winter' } }))
  on('theme.set', () => ({ value: { isDrawn: true } }) as never)
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'cleared' } }) as never)
  on('ui.status', () => ({ value: undefined }) as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))
}

type Node = { text?: string; props?: Record<string, unknown> }
type Shown = {
  find: (q: { type: string }) => Promise<unknown>
  findAll: (q: { type: string }) => Promise<readonly unknown[]>
}

// Запасная фигурка: куски "текст|цвет" по порядку
async function glyphs(ui: Shown): Promise<string[]> {
  const texts = (await ui.findAll({ type: 'Text' })) as Node[]
  return texts.map(t => `${t.text ?? ''}|${String(t.props?.color ?? '')}`)
}

// Что должна нарисовать фигурка: искра этого цвета и пять лампочек, горят первые lit
function fallback(mood: BuddyMood, lit: number): string[] {
  return [`✦ |${SPARK[mood]}`, ...BULBS.map((c, i) => `${i < 4 ? '● ' : '●'}|${i < lit ? c : OFF}`)]
}

// Что нарисовано талисманом терминала: куски "текст|цвет|фон"
async function sprite(ui: Shown): Promise<string> {
  const texts = (await ui.findAll({ type: 'Text' })) as Node[]
  return texts
    .filter(t => t.props === undefined || !('mono' in t.props))
    .filter(t => !(t.props && 'dimColor' in t.props))
    .map(t => `${t.text ?? ''}|${String(t.props?.color ?? '')}|${String(t.props?.backgroundColor ?? '')}`)
    .join('\n')
}

function expectedBig(mood: BuddyMood, tools: number) {
  return buddyRows(mood, 0, tools, 'big')
    .flat()
    .map(r => `${r.text}|${r.color ?? ''}|${r.backgroundColor ?? ''}`)
    .join('\n')
}

type TestBody = Extract<Parameters<typeof test>[1], (...args: any) => any>
async function december($: Parameters<TestBody>[0], on: On, glow?: 'on' | 'off') {
  engine(on)
  // там, где талисман спрятан, рисунок остается за движком: пустой Box
  on('ui.render', ($, e) => {
    const { Box } = $.ui.resolve(e)
    return <Box />
  })
  const clock = mock.clock(on, { now: new Date(2026, 11, 11, 12).getTime() })
  mock.store(on, glow === undefined ? undefined : { glow })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  return clock
}

test('на десктопе ячейка рядом с полем пуста: талисман стоит над полем', async ($, on) => {
  await december($, on)
  const ui = await $.ui.mount({ ...BESIDE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text' })).toBeFalsy()
  await ui.unmount()
})

test('в терминале (нет Svg) рядом с полем стоит фигурка из символов: искра и пять лампочек', async ($, on) => {
  await december($, on, 'off')
  const ui = await $.ui.mount(BESIDE)
  expect(await glyphs(ui)).toEqual(fallback('idle', 0))
  const text = (await glyphs(ui)).map(g => g.split('|')[0]).join('')
  expect(text).toBe('✦ ● ● ● ● ●')
  expect(text.length).toBe(11)
  const box = JSON.stringify(await ui.find({ type: 'Box' }))
  expect(box).not.toContain('backgroundColor')
  expect(box).not.toContain('borderStyle')
  await ui.unmount()
})

test('фигурка прячется без места: нужно 11 колонок', async ($, on) => {
  await december($, on, 'off')
  const tight = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, maxColumns: 10 } })
  expect(await tight.find({ type: 'Text' })).toBeFalsy()
  await tight.unmount()
  const exact = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, maxColumns: 11 } })
  expect(await glyphs(exact)).toEqual(fallback('idle', 0))
  await exact.unmount()
})

test('фигурка по настроению: покой, работа с лампочками, радость, прерывание', async ($, on) => {
  const clock = await december($, on, 'off')
  const ui = await $.ui.mount(BESIDE)
  expect(await glyphs(ui)).toEqual(fallback('idle', 0))

  await $.turn.start({ text: 'x', turnId: 't1' })
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('working', 0))

  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.tool.call({ tool: 'Read', file_path: '/a' })
  await $.tool.call({ tool: 'Grep', pattern: 'x' })
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('working', 3))

  for (let i = 0; i < 5; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('working', 5))

  // ответ: все лампочки горят, потом через 4 секунды покой с теми же вызовами
  await $.turn.complete(ANSWER)
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('done', 5))
  await clock.advance(3900)
  expect(await glyphs(ui)).toEqual(fallback('done', 5))
  await clock.advance(200)
  expect(await glyphs(ui)).toEqual(fallback('idle', 5))

  // прерванная задача: серая искра, лампочки погашены до следующей задачи
  await $.turn.start({ text: 'y', turnId: 't2' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ ...ANSWER, isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('oops', 0))
  await clock.advance(10000)
  expect(await glyphs(ui)).toEqual(fallback('oops', 0))
  await $.turn.start({ text: 'z', turnId: 't3' })
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('working', 0))
  await ui.unmount()
})

test('задачи субагентов не меняют настроение и не зажигают лампочки', async ($, on) => {
  const clock = await december($, on, 'off')
  const ui = await $.ui.mount(BESIDE)
  await $.turn.start({ text: 'sub', turnId: 's1', agentId: 'a1' } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' } as never)
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('idle', 0))

  await $.turn.start({ text: 'main', turnId: 'm1' })
  await $.turn.complete({ ...ANSWER, turnId: 's1', agentId: 'a1', isAborted: true, reason: 'aborted' } as never)
  await $.turn.complete({ ...ANSWER, turnId: 's1', agentId: 'a1' } as never)
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('working', 0))
  await ui.unmount()
})

test('новая сессия сбрасывает талисман', async ($, on) => {
  const clock = await december($, on, 'off')
  const ui = await $.ui.mount(BESIDE)
  await $.turn.start({ text: 'x', turnId: 't' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  expect(await glyphs(ui)).toEqual(fallback('idle', 0))
  await ui.unmount()
})

test('фигурка не анимируется по кадрам: время само рисунок не меняет', async ($, on) => {
  const clock = await december($, on, 'off')
  const ui = await $.ui.mount(BESIDE)
  const before = await glyphs(ui)
  await clock.advance(60000)
  expect(await glyphs(ui)).toEqual(before)
  await ui.unmount()
})

test('большой талисман в терминале: спрайт, моно-строки и бледная строка версии, при сиянии по умолчанию', async ($, on) => {
  await december($, on)
  const ui = await $.ui.mount(WELCOME)
  expect(await sprite(ui)).toBe(expectedBig('idle', 0))
  const tree = JSON.stringify(await ui.find({ type: 'Box' }))
  expect(tree).toContain('"mono":true')
  expect(tree).toContain('"dimColor":true')
  expect(tree).toContain('Claude Code v2.1.345 - Opus 5.5')
  await ui.unmount()
})

test('все поверхности рисуются без ошибок: Svg-поверхности без фигурки в ячейке, терминал с ней', async ($, on) => {
  await december($, on, 'off')
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const small = await $.ui.mount({ ...BESIDE, surface })
    if (surface === 'terminal') expect(await glyphs(small)).toEqual(fallback('idle', 0))
    else expect(await small.find({ type: 'Text' })).toBeFalsy()
    await small.unmount()
    const above = await $.ui.mount({ ...ABOVE, surface })
    if (surface === 'terminal') expect(await above.find({ type: 'Svg' })).toBeFalsy()
    else expect(await above.find({ type: 'Svg' })).toBeTruthy()
    await above.unmount()
    const big = await $.ui.mount({ ...WELCOME, surface })
    expect(await sprite(big)).toBe(expectedBig('idle', 0))
    await big.unmount()
  }
})

// ---------- талисман над полем ввода (AbovePrompt) ----------
async function aboveSource(ui: Shown): Promise<string> {
  const all = (await ui.findAll({ type: 'Svg' })) as { props?: { source?: string; alt?: string } }[]
  const node = all.find(n => String(n.props?.alt ?? '').startsWith('Талисман'))
  return node?.props?.source ?? ''
}

test('полоса над полем на десктопе: ряд прижат вправо, талисман в кнопке, без рамки и фона', async ($, on) => {
  await december($, on)
  const ui = await $.ui.mount(ABOVE)
  expect(await aboveSource(ui)).toBe(buddySvg('idle', 0))
  const all = (await ui.findAll({ type: 'Svg' })) as { props: Record<string, unknown> }[]
  const mascot = all.find(n => String(n.props.alt).startsWith('Талисман'))
  expect(mascot?.props.height).toBe(56)
  for (const n of all) expect(n.props.isInteractive).toBeFalsy()
  const tree = JSON.stringify(await ui.find({ type: 'Box' }))
  expect(tree).toContain('flex-end')
  expect(tree).not.toContain('borderStyle')
  expect(tree).not.toContain('backgroundColor')
  expect(await ui.find({ key: 'buddy' })).toBeTruthy()
  await ui.unmount()
})

test('на vscode и мобильном полоса это один рисунок без кнопок', async ($, on) => {
  await december($, on)
  for (const surface of ['vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...ABOVE, surface })
    expect(await aboveSource(ui)).toBe(buddySvg('idle', 0))
    expect(await ui.find({ type: 'Button' })).toBeFalsy()
    await ui.unmount()
  }
})

test('полный цикл над полем: рисунок меняется с настроением и числом горящих лампочек', async ($, on) => {
  const clock = await december($, on)
  const ui = await $.ui.mount(ABOVE)
  expect(await aboveSource(ui)).toBe(buddySvg('idle', 0))

  await $.turn.start({ text: 'x', turnId: 't1' })
  await clock.settle()
  expect(await aboveSource(ui)).toBe(buddySvg('working', 0))

  for (let i = 0; i < 3; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  await clock.settle()
  const three = await aboveSource(ui)
  expect(three).toBe(buddySvg('working', 3))
  expect(three).not.toBe(buddySvg('working', 0))

  for (let i = 0; i < 4; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  await clock.settle()
  const five = await aboveSource(ui)
  expect(five).toBe(buddySvg('working', 5))
  expect(five).toBe(buddySvg('working', 7))
  expect(five).not.toBe(three)

  await $.turn.complete(ANSWER)
  await clock.settle()
  expect(await aboveSource(ui)).toBe(buddySvg('done', 7))
  expect(buddySvg('done', 0)).toBe(buddySvg('done', 5))
  await clock.advance(4100)
  expect(await aboveSource(ui)).toBe(buddySvg('idle', 7))

  // прерывание: тусклый талисман, лампочки не горят
  await $.turn.start({ text: 'y', turnId: 't2' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ ...ANSWER, isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  const oops = await aboveSource(ui)
  expect(oops).toBe(buddySvg('oops', 1))
  expect(oops).toBe(buddySvg('oops', 5))
  expect(oops).toContain('url(#bodyDim)')
  await clock.advance(10000)
  expect(await aboveSource(ui)).toBe(oops)
  await ui.unmount()
})

test('все четыре настроения дают разные рисунки', () => {
  const all = (['idle', 'working', 'done', 'oops'] as const).map(m => buddySvg(m, 0))
  expect(new Set(all).size).toBe(4)
})

test('над полем ничего не рисуется, пока идет опрос (hasSurvey)', async ($, on) => {
  await december($, on)
  const ui = await $.ui.mount({ ...ABOVE, props: { ...ABOVE.props, hasSurvey: true } })
  expect(await ui.find({ type: 'Svg' })).toBeFalsy()
  await ui.unmount()
})

test('задачи субагентов не меняют талисмана над полем', async ($, on) => {
  const clock = await december($, on)
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'sub', turnId: 's1', agentId: 'a1' } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' } as never)
  await $.turn.complete({ ...ANSWER, turnId: 's1', agentId: 'a1', isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  expect(await aboveSource(ui)).toBe(buddySvg('idle', 0))
  await ui.unmount()
})

test('талисман в SVG: чистый вектор и меньше 12000 знаков при любом настроении и числе лампочек', () => {
  for (const mood of ['idle', 'working', 'done', 'oops'] as const) {
    for (let tools = 0; tools <= 8; tools++) {
      const svg = buddySvg(mood, tools)
      expect(svg.length).toBeLessThan(12000)
      expect(svg).not.toMatch(/<image|data:|base64|href|@import|@font-face|\\|<!--|<\?|foreignObject|feImage|<animate|<set\b/)
      expect(svg).not.toMatch(/url\((?!#)/)
      expect(svg).not.toMatch(/&(?!(amp|lt|gt|quot|apos);)/)
      expect(svg).toContain('prefers-reduced-motion')
    }
  }
})

test('лампочки: горят по числу вызовов, не больше пяти', () => {
  const lit = (svg: string) => (svg.match(/r="5" fill="#(?!5d6f85)/g) ?? []).length
  expect(lit(buddySvg('idle', 0))).toBe(0)
  expect(lit(buddySvg('working', 3))).toBe(3)
  expect(lit(buddySvg('working', 9))).toBe(5)
  expect(lit(buddySvg('done', 0))).toBe(5)
  expect(lit(buddySvg('oops', 4))).toBe(0)
})

test('тема выключена: талисмана нет нигде, и шейдер его не зовет', async ($, on) => {
  engine(on)
  on('ui.render', ($, e) => {
    const { Box } = $.ui.resolve(e)
    return <Box />
  })
  mock.clock(on, { now: new Date(2027, 2, 1, 12).getTime() })
  mock.store(on, { glow: 'off' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const beside = await $.ui.mount(BESIDE)
  expect(await beside.find({ type: 'Text' })).toBeFalsy()
  await beside.unmount()
  const welcome = await $.ui.mount(WELCOME)
  expect(await welcome.find({ type: 'Text' })).toBeFalsy()
  await welcome.unmount()
  const above = await $.ui.mount(ABOVE)
  expect(await above.find({ type: 'Svg' })).toBeFalsy()
  await above.unmount()
})

test('/winter off убирает талисмана и из ячейки, и из терминала, /winter on возвращает', async ($, on) => {
  const clock = await december($, on, 'off')
  await $.command.run({ command: 'winter', args: 'off' } as never)
  const off = await $.ui.mount(BESIDE)
  expect(await off.find({ type: 'Text' })).toBeFalsy()
  await off.unmount()
  const welcome = await $.ui.mount(WELCOME)
  expect(await welcome.find({ type: 'Text' })).toBeFalsy()
  await welcome.unmount()
  const above = await $.ui.mount(ABOVE)
  expect(await above.find({ type: 'Svg' })).toBeFalsy()
  await above.unmount()
  await $.command.run({ command: 'winter', args: 'on' } as never)
  await clock.settle()
  const back = await $.ui.mount(BESIDE)
  expect(await glyphs(back)).toEqual(fallback('idle', 0))
  await back.unmount()
  const aboveBack = await $.ui.mount(ABOVE)
  expect(await aboveSource(aboveBack)).toBe(buddySvg('idle', 0))
  await aboveBack.unmount()
})

test('тема выключена командой: у шейдера только три значения, талисмана в нем нет', async ($, on) => {
  await december($, on)
  await $.command.run({ command: 'winter', args: 'off' } as never)
  const ui = await $.ui.mount(BACKDROP)
  const node = JSON.parse(JSON.stringify(await ui.find({ type: 'Shader' }))) as { props: { values: Record<string, number> } }
  expect(Object.keys(node.props.values).sort()).toEqual(['day', 'energy', 'pulse'])
  await ui.unmount()
})
