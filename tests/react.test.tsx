import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { buddySvg as drawSvg } from '../hooks/buddy-svg'
import type { BuddyAct, BuddyLook } from '../hooks/buddy-svg'
import { DEFAULT_OUTFIT } from '../hooks/gifts'
import { sceneSvg } from '../hooks/scene'
import type { SceneMood } from '../hooks/scene'
import { actForPress, isTestRun, parseTree, toolOutcome } from '../hooks/register'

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

// Что отвечает движок на tool.call: меняется по ходу теста
const OK = { result: { stdout: '', stderr: '', interrupted: false }, text: '' }
const FAIL = { isError: true, result: 'Exit code 1', text: 'Exit code 1' }
let toolAnswer: unknown = OK

function engine(on: On) {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'winter' } }))
  on('theme.set', () => ({ value: { isDrawn: true } }) as never)
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'cleared' } }) as never)
  on('ui.status', () => ({ value: undefined }) as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => toolAnswer as never)
  on('prompt.edit', (_, e) => ({ text: e.text, cursor: e.cursor }) as never)
  on('prompt.change', () => ({}) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('ui.render', ($, e) => {
    const { Box } = $.ui.resolve(e)
    return <Box />
  })
}

async function setup($: Dollar, on: On, opts: { now?: Date; store?: Record<string, unknown> } = {}) {
  toolAnswer = OK
  engine(on)
  const clock = mock.clock(on, { now: (opts.now ?? new Date(2026, 11, 11, 12)).getTime() })
  mock.store(on, opts.store)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  return clock
}

async function mascot(ui: Shown): Promise<string> {
  const all = (await ui.findAll({ type: 'Svg' })) as { props?: { source?: string; alt?: string } }[]
  return all.find(n => String(n.props?.alt ?? '').startsWith('Талисман'))?.props?.source ?? ''
}
const textOf = async (ui: Shown, key: string) => ((await ui.find({ key })) as { text?: string } | undefined)?.text
function svg(act: BuddyAct, nonce: number, extra: Partial<BuddyLook> = {}) {
  return drawSvg({ mood: 'idle', tools: 0, outfit: DEFAULT_OUTFIT, garland: 'color', act, nonce, ...extra })
}
const backdropSvg = async (ui: Shown) => JSON.stringify(await ui.find({ type: 'Svg' }))
const MIN = 60 * 1000

// ---------- тепло ----------
test('тепло: три нажатия за 10 секунд дают первый уровень, восемь за 20 второй, потом остывает', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  for (let n = 1; n <= 2; n++) {
    await ui.press({ key: 'buddy' })
    await clock.advance(1500)
  }
  expect(await mascot(ui)).not.toContain('fill="#ff7f8a"')
  await ui.press({ key: 'buddy' })
  expect(await mascot(ui)).toBe(svg('wave', 3, { warmth: 1 }))
  expect(await mascot(ui)).toContain('fill="#ff7f8a"')
  await clock.advance(1500)
  for (let n = 4; n <= 8; n++) {
    await ui.press({ key: 'buddy' })
    await clock.advance(1500)
  }
  // восьмое нажатие: сияющий и довольный, сердечко всплывает при нажатии
  await ui.press({ key: 'buddy' })
  const hot = await mascot(ui)
  expect(hot).toContain('class="ht"')
  await clock.advance(2000)
  expect(await mascot(ui)).toBe(svg('none', 0, { warmth: 2 }))
  expect(await mascot(ui)).not.toContain('class="ht"')
  // двадцать секунд без нажатий: падает на уровень
  await clock.advance(20100)
  expect(await mascot(ui)).toBe(svg('none', 0, { warmth: 1 }))
  await clock.advance(20100)
  expect(await mascot(ui)).toBe(svg('none', 0, { warmth: 0 }))
  await ui.unmount()
})

test('тепло: редкие нажатия (раз в 11 секунд) его не греют', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  for (let n = 1; n <= 6; n++) {
    await ui.press({ key: 'buddy' })
    expect(await mascot(ui)).toBe(svg(actForPress(n), n, { warmth: 0 }))
    await clock.advance(11000)
  }
  await ui.unmount()
})

// ---------- сон ----------
test('сон: через 4 минуты тишины спит, пока идет задача не спит, нажатие и задача будят', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await clock.advance(4 * MIN - 1000)
  expect(await mascot(ui)).toBe(svg('none', 0))
  await clock.advance(2000)
  expect(await mascot(ui)).toBe(svg('none', 0, { sleep: true }))
  expect(await mascot(ui)).toContain('class="zz"')

  // нажатие на Клодика будит: играет его собственное действие, а не потягивание
  await ui.press({ key: 'buddy' })
  expect(await mascot(ui)).toBe(svg('wave', 1))
  await clock.advance(5000)

  // другая кнопка будит потягиванием
  await clock.advance(4 * MIN + 1000)
  expect(await mascot(ui)).toBe(svg('none', 0, { sleep: true }))
  await ui.press({ key: 'controls' })
  expect(await mascot(ui)).toBe(svg('wake', 2))
  await clock.advance(2000)
  expect(await mascot(ui)).toBe(svg('none', 0))

  // начало задачи будит, а во время задачи сна нет
  await clock.advance(4 * MIN + 1000)
  expect(await mascot(ui)).toBe(svg('none', 0, { sleep: true }))
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('wake', 3, { mood: 'working' }))
  await clock.advance(10 * MIN)
  expect(await mascot(ui)).not.toContain('class="zz"')
  await $.turn.complete(ANSWER)
  await clock.settle()
  await clock.advance(5000)
  await clock.advance(4 * MIN + 1000)
  expect(await mascot(ui)).toContain('class="zz"')
  await ui.unmount()
})

test('сон: завершение задачи тоже будит', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.advance(1000)
  await $.turn.complete({ ...ANSWER, isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  await clock.advance(5000)
  await clock.advance(4 * MIN + 1000)
  expect(await mascot(ui)).toContain('class="zz"')
  await ui.unmount()
})

// ---------- реакции на работу ----------
test('какие команды считаются запуском тестов', () => {
  const yes = [
    'npm test', 'npm run test', 'NPM TEST', 'pnpm test', 'yarn test', 'bun test', 'bun run test', 'npm run test:unit',
    'npx vitest run', 'jest --watch', 'pytest -q', 'python -m pytest tests/', 'go test ./...', 'cargo test --all',
    'dotnet test', 'gradle test', './gradlew test', 'gradlew.bat test', 'mvn test', 'vendor/bin/phpunit',
    'bundle exec rspec', 'claude plugin test .', 'cd app && npm test',
  ]
  for (const c of yes) expect(isTestRun(c)).toBe(true)
  const no = [
    'echo test', 'cat pytest.ini', 'git commit -m "fix tests"', 'npm install latest', 'ls latest', 'cat jest.config.js',
    'git log --oneline', 'npm run build', 'echo latest', 'contest', 'grep -r attest src',
  ]
  for (const c of no) expect(isTestRun(c)).toBe(false)
})

test('итог вызова: успех, сбой, прерван пользователем', () => {
  expect(toolOutcome(OK)).toBe('ok')
  expect(toolOutcome({ result: {} })).toBe('ok')
  expect(toolOutcome(FAIL)).toBe('fail')
  expect(toolOutcome({ result: { interrupted: true } })).toBe('interrupted')
  expect(toolOutcome({ isError: true, result: 'x', text: 'Command was interrupted by the user' })).toBe('interrupted')
  expect(toolOutcome({ deny: 'нельзя' })).toBe('none')
  expect(toolOutcome(undefined)).toBe('none')
})

const CHEER = ['Тесты зеленые!', 'Все прошло, ура!', 'Зеленое! Люблю зеленое.', 'Тесты проходят!']
const RED = ['Тесты красные. Починим.', 'Упало. Разберемся.', 'Красное. Но мы его победим.', 'Тесты упали, бывает.']
const OUCH = ['Ой. Бывает.', 'Не вышло. Попробуем иначе.', 'Ай. Ничего, дальше.', 'Команда споткнулась.']

test('тесты прошли: ликует и говорит; обычная команда без реакции; фон не трогается', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  const before = await backdropSvg(back)
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('none', 0, { tools: 1 }))
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('cheer', 1, { tools: 2 }))
  expect(CHEER).toContain((await textOf(ui, 'bubble')) ?? '')
  expect(await mascot(ui)).toContain('class="cf"')
  expect(await backdropSvg(back)).toBe(before)
  await clock.advance(1900)
  expect(await mascot(ui)).toBe(svg('none', 0, { tools: 2 }))
  await $.tool.call({ tool: 'PowerShell', command: 'dotnet test' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('cheer', 2, { tools: 3 }))
  await back.unmount()
  await ui.unmount()
})

test('сбой команды: морщится не чаще раза в 8 секунд; для тестов свои реплики', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const back = await $.ui.mount(BACKDROP)
  const before = await backdropSvg(back)
  toolAnswer = FAIL
  await $.tool.call({ tool: 'Bash', command: 'make' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('ouch', 1, { tools: 1 }))
  expect(OUCH).toContain((await textOf(ui, 'bubble')) ?? '')
  await clock.advance(2000)
  await $.tool.call({ tool: 'Bash', command: 'make' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('none', 0, { tools: 2 }))
  await clock.advance(6100)
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('ouch', 2, { tools: 3 }))
  expect(RED).toContain((await textOf(ui, 'bubble')) ?? '')
  expect(await backdropSvg(back)).toBe(before)
  await back.unmount()
  await ui.unmount()
})

test('прерванная пользователем команда и вызовы субагентов реакций не вызывают', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  toolAnswer = { isError: true, result: 'x', text: 'Interrupted by user' }
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  toolAnswer = { result: { interrupted: true } }
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  toolAnswer = FAIL
  await $.tool.call({ tool: 'Bash', command: 'npm test', agentId: 'a1' } as never)
  toolAnswer = OK
  await $.tool.call({ tool: 'Bash', command: 'npm test', agentId: 'a1' } as never)
  await clock.settle()
  // прерванные команды главного агента лампочку зажигают (это обычный вызов), реакции нет
  expect(await mascot(ui)).toBe(svg('none', 0, { tools: 2 }))
  await ui.unmount()
})

test('нажатие на Клодика важнее реакции на команду', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await ui.press({ key: 'buddy' })
  toolAnswer = FAIL
  await $.tool.call({ tool: 'Bash', command: 'make' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('wave', 1, { tools: 1 }))
  await ui.unmount()
})

test('реакция будит спящего', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await clock.advance(4 * MIN + 1000)
  expect(await mascot(ui)).toContain('class="zz"')
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  await clock.settle()
  expect(await mascot(ui)).toBe(svg('cheer', 1, { tools: 1 }))
  await ui.unmount()
})

// ---------- термос ----------
test('термос: через 5 минут задачи появляется, строка о работе с термосом, после задачи исчезает', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'x', turnId: 't' })
  await clock.advance(5 * MIN - 1000)
  expect(await mascot(ui)).not.toContain('class="stm"')
  await clock.advance(2000)
  expect(await mascot(ui)).toBe(svg('none', 0, { mood: 'working', thermos: true }))
  expect(await textOf(ui, 'bubble')).toContain(', с термосом')
  await $.turn.complete(ANSWER)
  await clock.settle()
  expect(await mascot(ui)).not.toContain('class="stm"')
  expect((await textOf(ui, 'bubble')) ?? '').not.toContain('с термосом')
  await ui.unmount()
})

test('термос не появляется у задачи субагента', async ($, on) => {
  const clock = await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'sub', turnId: 's', agentId: 'a1' } as never)
  await clock.advance(6 * MIN)
  expect(await mascot(ui)).not.toContain('class="stm"')
  await ui.unmount()
})

// ---------- подглядывание ----------
test('подглядывание: пока в поле ввода больше 80 знаков, состояние меняется только на пороге', async ($, on) => {
  await setup($, on)
  const ui = await $.ui.mount(ABOVE)
  const edit = (text: string) =>
    (($.prompt as unknown) as { edit: (a: unknown) => Promise<unknown> }).edit({ origin: { kind: 'person' }, text, cursor: text.length, start: text.length, end: text.length, inputText: 'x' })
  await edit('x'.repeat(50))
  expect(await mascot(ui)).toBe(svg('none', 0))
  await edit('x'.repeat(81))
  expect(await mascot(ui)).toBe(svg('none', 0, { peek: true }))
  await edit('x'.repeat(120))
  expect(await mascot(ui)).toBe(svg('none', 0, { peek: true }))
  await $.prompt.submit({ text: 'x'.repeat(120) } as never)
  expect(await mascot(ui)).toBe(svg('none', 0))
  await ui.unmount()
})

// ---------- елка ----------
const orn = (s: string) => (s.match(/class=\\"o[0-4]/g) ?? []).length

test('елка: каждый ответ вешает игрушку в той же перерисовке фона, что и волна света', async ($, on) => {
  const clock = await setup($, on, { store: { tree: 4 } })
  const back = await $.ui.mount(BACKDROP)
  expect(orn(await backdropSvg(back))).toBe(4)
  for (let n = 5; n <= 7; n++) {
    await $.turn.start({ text: 'x', turnId: 't' })
    await clock.settle()
    expect(orn(await backdropSvg(back))).toBe(n - 1)
    await $.turn.complete(ANSWER)
    await clock.settle()
    const s = await backdropSvg(back)
    // первая же перерисовка после ответа и волна, и новая игрушка, и ее появление
    expect(s).toContain('class=\\"wave\\"')
    expect(orn(s)).toBe(n)
    expect(s).toContain('ofr')
    await clock.advance(4600)
    expect(await backdropSvg(back)).not.toContain('class=\\"o0 ofr\\"')
  }
  await back.unmount()
})

test('елка: прерванные задачи и задачи субагентов игрушек не вешают', async ($, on) => {
  const clock = await setup($, on, { store: { tree: 3 } })
  const back = await $.ui.mount(BACKDROP)
  await $.turn.start({ text: 'x', turnId: 't' })
  await $.turn.complete({ ...ANSWER, isAborted: true, reason: 'aborted' } as never)
  await clock.settle()
  await $.turn.start({ text: 'sub', turnId: 's', agentId: 'a1' } as never)
  await $.turn.complete({ ...ANSWER, turnId: 's', agentId: 'a1' } as never)
  await clock.settle()
  expect(orn(await backdropSvg(back))).toBe(3)
  await back.unmount()
})

test('елка: счет сохраняется между сессиями; звезда на 12, мерцание и гирлянда на 24', async ($, on) => {
  const clock = await setup($, on, { store: { tree: 11 } })
  const back = await $.ui.mount(BACKDROP)
  expect(await backdropSvg(back)).not.toContain('class=\\"tsr\\"')
  await $.turn.start({ text: 'x', turnId: 't' })
  await $.turn.complete(ANSWER)
  await clock.settle()
  expect(await backdropSvg(back)).toContain('class=\\"tsr\\"')
  expect(await backdropSvg(back)).not.toContain('class=\\"tg\\"')
  await clock.advance(6000)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  expect(orn(await backdropSvg(back))).toBe(12)
  await back.unmount()
})

test('елка: на 24 игрушки мерцают и ее обвивает гирлянда, выше 24 рисуется 24', async ($, on) => {
  await setup($, on, { store: { tree: 99 } })
  const back = await $.ui.mount(BACKDROP)
  const s = await backdropSvg(back)
  expect(orn(s)).toBe(24)
  expect(s).toContain('class=\\"tg\\"')
  expect(s).toContain('tk t')
  expect(s).toContain('class=\\"tsr\\"')
  await back.unmount()
})

test('елка: испорченное значение в хранилище это ноль игрушек', async ($, on) => {
  await setup($, on, { store: { tree: 'мусор' } })
  const back = await $.ui.mount(BACKDROP)
  expect(orn(await backdropSvg(back))).toBe(0)
  expect(await backdropSvg(back)).toContain('class=\\"xt\\"')
  await back.unmount()
  expect([parseTree('x'), parseTree(null), parseTree(-5), parseTree(7.9), parseTree(NaN), parseTree(30)]).toEqual([0, 0, 0, 7, 0, 30])
})

test('елка: реплики в облачке на 3, 12 и 24 ответе', async ($, on) => {
  const clock = await setup($, on, { store: { tree: 2 } })
  const ui = await $.ui.mount(ABOVE)
  const finish = async () => {
    await $.turn.start({ text: 'x', turnId: 't' })
    await $.turn.complete(ANSWER)
    await clock.settle()
    const line = (await textOf(ui, 'bubble')) ?? ''
    await clock.advance(5000)
    return line
  }
  expect(await finish()).toBe('На елке уже 3 игрушки')
  expect(await finish()).not.toContain('елке')
  await ui.unmount()
})

test('елка: особые реплики на 12 и 24', async ($, on) => {
  const clock = await setup($, on, { store: { tree: 11 } })
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'x', turnId: 't' })
  await $.turn.complete(ANSWER)
  await clock.settle()
  expect(await textOf(ui, 'bubble')).toBe('Звезда на елке!')
  await ui.unmount()
})

test('елка: на 24-м ответе реплика про наряженную елку', async ($, on) => {
  const clock = await setup($, on, { store: { tree: 23 } })
  const ui = await $.ui.mount(ABOVE)
  await $.turn.start({ text: 'x', turnId: 't' })
  await $.turn.complete(ANSWER)
  await clock.settle()
  expect(await textOf(ui, 'bubble')).toBe('Елка наряжена полностью!')
  await ui.unmount()
})

// ---------- чистота и размер ----------
const FORBIDDEN = /<image|data:|base64|href|@import|@font-face|\\|<!--|<\?|foreignObject|feImage|<animate|<set\b/

test('талисман в худших случаях: меньше 12000 знаков и чистый вектор', () => {
  let worst = 0
  const extras = ['none', 'star', 'holly', 'earmuffs', 'antlers', 'bow', 'santa', 'crown', 'glasses', 'mittens'] as const
  const acts: BuddyAct[] = ['none', 'wave', 'jump', 'sneeze', 'hatoff', 'throw', 'gift', 'wake', 'cheer', 'ouch']
  for (const mood of ['idle', 'working', 'done', 'oops'] as const) {
    for (const extra of extras) {
      for (const act of acts) {
        for (const state of [
          { warmth: 2 as const, thermos: true, sleep: false, peek: false },
          { warmth: 1 as const, thermos: false, sleep: true, peek: false },
          { warmth: 0 as const, thermos: true, sleep: false, peek: true },
        ]) {
          const s = drawSvg({ mood, tools: 5, outfit: { ...DEFAULT_OUTFIT, extra }, garland: 'run', act, nonce: 3, flip: true, ...state })
          worst = Math.max(worst, s.length)
          expect(s.length).toBeLessThan(12000)
          expect(s).not.toMatch(FORBIDDEN)
          expect(s).toContain('prefers-reduced-motion')
        }
      }
    }
  }
  expect(worst).toBeGreaterThan(5000)
})

test('все новые рисунки различаются', () => {
  const variants = [
    svg('none', 0), svg('none', 0, { warmth: 1 }), svg('none', 0, { warmth: 2 }), svg('none', 0, { sleep: true }),
    svg('none', 0, { thermos: true }), svg('none', 0, { peek: true }), svg('wake', 1), svg('cheer', 1), svg('ouch', 1),
  ]
  expect(new Set(variants).size).toBe(variants.length)
})

test('фон с девятью шарами и 24 игрушками: любое настроение короче 50000 знаков', () => {
  for (const mood of ['idle', 'working', 'done', 'midnight', 'snowball'] as SceneMood[]) {
    for (const fresh of [false, true]) {
      const s = sceneSvg(mood, { x: 0.1, y: 0.1, n: 3 }, { balls: 9, fresh, scarf: '#d9a520', tree: { count: 24, fresh } })
      expect(s.length).toBeLessThan(50000)
      expect(s).not.toMatch(/<image|data:|href|@import|@font-face|\\|<!--|foreignObject|feImage/)
    }
  }
})

test('елка в сцене: игрушки по порядку, звезда с 12, гирлянда и мерцание с 24', () => {
  expect(orn(sceneSvg('idle', null))).toBe(0)
  expect(sceneSvg('idle', null)).toContain('class="xt"')
  const five = sceneSvg('idle', null, { balls: 0, fresh: false, tree: { count: 5, fresh: false } })
  expect((five.match(/class="o\d"/g) ?? []).length).toBe(5)
  expect(five).not.toContain('class="tsr"')
  const twelve = sceneSvg('idle', null, { balls: 0, fresh: false, tree: { count: 12, fresh: false } })
  expect(twelve).toContain('class="tsr"')
  expect(twelve).not.toContain('class="tg"')
  const full = sceneSvg('idle', null, { balls: 0, fresh: true, tree: { count: 30, fresh: true } })
  expect((full.match(/class="o\d tk t\d/g) ?? []).length).toBe(24)
  expect(full).toContain('class="tg"')
  expect(full).toContain('ofr')
})
