import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs, ThemeSound, ThemeStyle, Timer } from 'claude-code'

import { buddyRows } from './buddy'
import { buddySvg, giftBoxSvg, snowballSvg, snowflakeSvg, snowmanSvg } from './buddy-svg'
import type { BuddyAct } from './buddy-svg'
import {
  DEFAULT_GARLAND,
  DEFAULT_OUTFIT,
  SEASON_DAYS,
  dayIndex,
  giftFor,
  unlockedGarlands,
  unlockedOutfits,
} from './gifts'
import type { GarlandMode, Outfit } from './gifts'
import type { BuddyMood, BuddySize, Run } from './buddy'
import { makeColors } from './make-colors.js'
import { sceneSvg } from './scene'
import type { SceneMood } from './scene'
import { CLICK_PHRASES, DONE_PHRASES, IDLE_PHRASES, OOPS_PHRASES, SNOWBALL_PHRASES, countdownPhrase, pick, plural, workingPhrase } from './phrases'

// ---------- цвета: ночь в тайге и снежный день ----------
const palette = makeColors({
  label: 'Зимний прииск',
  roles: { accent: '#d9a520', danger: '#c8323f', success: '#2f8f57', warning: '#d08a1e', pro: '#5b7fd1' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e4edf6',
        'surface-1': '#edf3f9',
        'surface-2': '#f6f9fc',
        'surface-3': '#f6f9fc',
        'text-primary': '#11233a',
        'text-secondary': '#2f4560',
        'text-muted': '#4f6580',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a1526',
        'surface-1': '#0f1d33',
        'surface-2': '#14243d',
        'surface-3': '#182a45',
        'text-primary': '#eaf2fb',
        'text-secondary': '#c3d2e4',
        'text-muted': '#9db0c8',
      },
    },
  },
})

const RIBBON = '#c8323f'
const GOLD = '#e8b923'
const PINE = '#2f8f57'
const SNOWCAP = '#f4f8ff'
const FROST = '#9db8d6'

// ---------- сообщения ----------
// Твои сообщения: лед со снежной шапкой поверху.
// Мои ответы: бирка от подарка, с лентой или веточкой в уголке.
// Вызовы инструментов: огоньки гирлянды поверху.
const STYLE: ThemeStyle = {
  Heading: { fontFamily: ['serif'], fontWeight: 'semibold' },
  UserMessage: {
    color: 'text-primary',
    backgroundColor: 'surface-2',
    paddingTop: 18,
    paddingX: 14,
    paddingBottom: 12,
    shadow: { y: 2, blur: 10, color: '#0006' },
    fill: {
      vector: {
        viewBox: 96,
        slice: 24,
        repeat: true,
        paths: [
          { d: 'M0 14Q0 6 8 6H88Q96 6 96 14V88Q96 96 88 96H8Q0 96 0 88Z', color: 'surface-2' },
          { d: 'M0 14Q0 6 8 6H88Q96 6 96 14V88Q96 96 88 96H8Q0 96 0 88Z', color: FROST, strokeWidth: 1 },
          {
            d: 'M2 12Q2 4 10 3Q16 0 24 3Q32 -1 40 3Q48 0 56 3Q64 -1 72 3Q80 0 88 3Q95 4 94 12Q88 16 82 13Q76 17 70 13Q64 17 58 13Q52 18 46 13Q40 17 34 13Q28 16 22 13Q16 17 10 13Q5 16 2 12Z',
            color: SNOWCAP,
          },
          {
            d: 'M2 12Q5 16 10 13Q16 17 22 13Q28 16 34 13Q40 17 46 13Q52 18 58 13Q64 17 70 13Q76 17 82 13Q88 16 94 12',
            color: FROST,
            strokeWidth: 1,
          },
        ],
      },
    },
  },
  AssistantMessage: [
    {
      color: 'text-primary',
      backgroundColor: 'surface-1',
      paddingTop: 16,
      paddingX: 14,
      paddingBottom: 12,
      fill: {
        vector: {
          viewBox: 96,
          slice: 32,
          paths: [
            { d: 'M0 6Q0 0 6 0H90Q96 0 96 6V90Q96 96 90 96H6Q0 96 0 90Z', color: 'surface-1' },
            { d: 'M70 0H80L96 16V26Z', color: RIBBON },
            { d: 'M84 6Q78 -2 74 4Q78 10 84 6ZM84 6Q90 -2 94 4Q90 10 84 6Z', color: '#8f1f2b' },
            { d: 'M82 4h4v4h-4Z', color: GOLD },
            { d: 'M8 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z', color: FROST },
          ],
        },
      },
    },
    {
      color: 'text-primary',
      backgroundColor: 'surface-1',
      paddingTop: 14,
      paddingX: 14,
      paddingBottom: 12,
      fill: {
        vector: {
          viewBox: 96,
          slice: 32,
          paths: [
            { d: 'M0 6Q0 0 6 0H90Q96 0 96 6V90Q96 96 90 96H6Q0 96 0 90Z', color: 'surface-1' },
            { d: 'M8 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z', color: FROST },
          ],
        },
      },
    },
    {
      color: 'text-primary',
      backgroundColor: 'surface-1',
      paddingTop: 16,
      paddingX: 14,
      paddingBottom: 12,
      fill: {
        vector: {
          viewBox: 96,
          slice: 32,
          paths: [
            { d: 'M0 6Q0 0 6 0H90Q96 0 96 6V90Q96 96 90 96H6Q0 96 0 90Z', color: 'surface-1' },
            { d: 'M76 4Q84 2 90 8Q84 8 82 12Q80 8 76 4Z', color: PINE },
            { d: 'M86 2Q92 6 92 14Q88 10 84 10Q86 6 86 2Z', color: PINE },
            { d: 'M80 12a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0ZM84 15a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0Z', color: RIBBON },
          ],
        },
      },
    },
      {
      color: 'text-primary',
      backgroundColor: 'surface-1',
      paddingTop: 14,
      paddingX: 14,
      paddingBottom: 12,
      fill: {
        vector: {
          viewBox: 96,
          slice: 32,
          paths: [
            { d: 'M0 6Q0 0 6 0H90Q96 0 96 6V90Q96 96 90 96H6Q0 96 0 90Z', color: 'surface-1' },
            { d: 'M8 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z', color: FROST },
          ],
        },
      },
    },
  ],
  ToolUse: {
    backgroundColor: 'surface-1',
    radius: 10,
    paddingX: 10,
    paddingTop: 12,
    fill: {
      vector: {
        viewBox: 48,
        slice: 12,
        repeat: true,
        paths: [
          { d: 'M0 8Q0 2 6 2H42Q48 2 48 8V42Q48 48 42 48H6Q0 48 0 42Z', color: 'surface-1' },
          { d: 'M0 4H12Q18 8 24 4T36 4H48', color: '#5b6b5e', strokeWidth: 1 },
          { d: 'M15.6 8.5a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0Z', color: RIBBON },
          { d: 'M27.6 2.5a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0Z', color: GOLD },
        ],
      },
    },
  },
}

// ---------- звук: ветер, далекие колокольчики, бубенцы ----------
const SOUND: ThemeSound = {
  // фонового звука (ветер и редкие колокольчики) нет: убран по просьбе, остались только сигналы
  cues: {
    send: {
      layers: [
        { wave: 'white', gain: 0.04, filter: { type: 'bandpass', hz: 4000 }, attack: 0.002, release: 0.15 },
        { wave: 'bell', notes: ['A5', 'E6'], step: 0.05, gain: 0.08, release: 0.5 },
      ],
    },
    tool: { layers: [{ wave: 'bell', notes: ['G5'], gain: 0.025, release: 0.12 }] },
    done: { layers: [{ wave: 'bell', notes: ['G5', 'E6'], step: 0.14, gain: 0.12, release: 1.0 }], reverb: 0.4 },
    ask: { layers: [{ wave: 'bell', notes: ['G5', 'D6'], step: 0.15, gain: 0.16, release: 0.8 }] },
    error: { layers: [{ wave: 'triangle', notes: ['E4'], glide: -3, gain: 0.12, release: 0.5 }] },
    compact: { layers: [{ wave: 'pink', gain: 0.12, filter: { type: 'lowpass', hz: 1400, to: 200 }, attack: 0.05, release: 0.9 }] },
    click: { layers: [{ wave: 'bell', notes: ['C6', 'D6', 'E6', 'G6', 'A6', 'C7'], gain: 0.12, release: 0.7 }] },
  },
}

const SCENE = 'zimniy-priisk'
const LOOK: ThemeSetArgs = {
  colors: palette.theme,
  backdrop: { scene: SCENE, glass: { blur: 16, opacity: 0.72 } },
  style: STYLE,
  sound: SOUND,
}

// ---------- состояние: настроение фона и талисман ----------
const mood = atom({ plugin: 'winter-theme', key: 'mood' } as const, 'idle' as SceneMood)
const buddyMood = atom({ plugin: 'winter-theme', key: 'buddyMood' } as const, 'idle' as BuddyMood)
const buddyTools = atom({ plugin: 'winter-theme', key: 'buddyTools' } as const, 0)
// полоса над полем ввода: действие талисмана, счетчик нажатий, облачко, панель, календарь
const buddyAct = atom({ plugin: 'winter-theme', key: 'buddyAct' } as const, 'none' as BuddyAct)
const buddyNonce = atom({ plugin: 'winter-theme', key: 'buddyNonce' } as const, 0)
const buddyPresses = atom({ plugin: 'winter-theme', key: 'buddyPresses' } as const, 0)
const bubbleText = atom({ plugin: 'winter-theme', key: 'bubbleText' } as const, '')
const workSecs = atom({ plugin: 'winter-theme', key: 'workSecs' } as const, 0)
const controlsOpen = atom({ plugin: 'winter-theme', key: 'controlsOpen' } as const, false)
const openedDays = atom({ plugin: 'winter-theme', key: 'openedDays' } as const, [] as number[])
const outfitId = atom({ plugin: 'winter-theme', key: 'outfitId' } as const, DEFAULT_OUTFIT.id)
const buddyFlip = atom({ plugin: 'winter-theme', key: 'buddyFlip' } as const, false)
// снеговики: всего шаров 0..18 (первые 9 на фоне, остальные на плашке) и отдельно
// шары фона min(всего, 9): фон читает только их, поэтому шары плашки его не перерисовывают
const snowmen = atom({ plugin: 'winter-theme', key: 'snowmen' } as const, 0)
const snowBack = atom({ plugin: 'winter-theme', key: 'snowBack' } as const, 0)
// тепло от поглаживаний, сон и термос
const warmth = atom({ plugin: 'winter-theme', key: 'warmth' } as const, 0 as 0 | 1 | 2)
const asleep = atom({ plugin: 'winter-theme', key: 'asleep' } as const, false)
const thermos = atom({ plugin: 'winter-theme', key: 'thermos' } as const, false)
const meltTick = atom({ plugin: 'winter-theme', key: 'meltTick' } as const, 0)
const garlandMode = atom({ plugin: 'winter-theme', key: 'garlandMode' } as const, DEFAULT_GARLAND as GarlandMode)

// ---------- даты: тема живет с 1 декабря по Старый Новый год ----------
type Mode = 'auto' | 'on' | 'off'

// Метка дня: индекс дня сезона и подпись отсчета. Меняется раз в сутки.
async function dayKeyNow($: EngineInterface): Promise<string> {
  const now = new Date(await $.clock.now())
  return `${dayIndex(now) ?? ''}|${countdownPhrase(now)}`
}

function inSeason(now: Date): boolean {
  const m = now.getMonth()
  const d = now.getDate()
  return m === 11 || (m === 0 && d <= 14)
}

let calmTimer: Timer | undefined
let dayTimer: Timer | undefined
let dayKey = ''
let midnightTimer: Timer | undefined
let isOn = false

async function readMode($: EngineInterface): Promise<Mode> {
  const v = await $.store.get('mode').catch(() => undefined)
  return v === 'on' || v === 'off' ? v : 'auto'
}

// Флаги сияния и звука живут в памяти: читаются из хранилища один раз при запуске и
// меняются кнопками панели и командой /winter glow. Отрисовка в хранилище не ходит.
let glowOn = true // сияние включено, пока в хранилище не 'off'
let soundOn = true // звук отдается теме, пока в хранилище не 'off'

async function loadFlags($: EngineInterface) {
  glowOn = (await $.store.get('glow').catch(() => undefined)) !== 'off'
  soundOn = (await $.store.get('sound').catch(() => undefined)) !== 'off'
}

// Звук мод может только отдать теме или не отдать: громкость и кнопка динамика у приложения
async function lookFor(_$: EngineInterface): Promise<ThemeSetArgs> {
  if (soundOn) return LOOK
  return { colors: LOOK.colors, backdrop: LOOK.backdrop, style: LOOK.style }
}

async function setLook($: EngineInterface): Promise<string> {
  let result
  // Отмечаем заранее: фон рисуется уже во время theme.set и должен видеть тему включенной.
  isOn = true
  try {
    result = await $.theme.set(await lookFor($))
  } catch {
    // старая сборка не знает звука или стиля: ставим тему без них
    result = await $.theme.set({ colors: LOOK.colors, backdrop: LOOK.backdrop })
  }
  isOn = true
  // старые версии мода писали в строку состояния отсчет; мод больше ничего туда не пишет
  $.ui.status(undefined)
  // Фон мог успеть нарисоваться, пока тема ставилась и isOn был false: тогда
  // талисман скрыт до первой задачи. Просим перерисовать.
  $.ui.invalidate('ui.render')
  return result.isDrawn ? 'Зимний прииск включен.' : `Тема задана, но не рисуется: ${result.reason}`
}

// Решает, нужна ли тема сейчас. Тему шлет только при смене состояния;
// сама по окончании сезона не снимает: снимать тему можно только по просьбе.
async function apply($: EngineInterface, asked: boolean): Promise<string> {
  const mode = await readMode($)
  const now = new Date(await $.clock.now())
  const want = mode === 'on' || (mode === 'auto' && inSeason(now))

  if (!want) {
    if (asked && isOn) {
      await $.theme.clear().catch(() => undefined)
      $.ui.status(undefined)
      isOn = false
    }
    return mode === 'off' ? 'Зимний прииск выключен.' : 'Сейчас не сезон: тема ждет 1 декабря.'
  }

  return isOn ? 'Зимний прииск включен.' : await setLook($)
}

// Настроение фона на время: потом само возвращается в покой
function showMood($: EngineInterface, next: SceneMood, ms: number) {
  calmTimer?.cancel()
  void update($, mood, () => next).catch(() => undefined)
  calmTimer = $.clock.after(ms, () => {
    void update($, mood, () => 'idle' as SceneMood).catch(() => undefined)
  })
}

// В полночь на Новый год: салют на 20 секунд
async function armMidnight($: EngineInterface) {
  midnightTimer?.cancel()
  const now = new Date(await $.clock.now())
  const next = new Date(now.getFullYear() + 1, 0, 1)
  const ms = next.getTime() - now.getTime()
  if (now.getMonth() === 11 && ms > 0 && ms < 26 * 60 * 60 * 1000) {
    midnightTimer = $.clock.after(ms, () => {
      if (isOn) {
        showMood($, 'midnight', 20000)
        say($, 'С Новым годом!', 20000)
      }
    })
  }
}

// ---------- талисман: искорка в шарфе, живет рядом с полем ввода ----------
// Таймера кадров нет: на десктопе талисман рисует шейдер и анимирует себя сам,
// а большой талисман терминала рисуется один раз при запуске (кадр 0).
const DONE_MS = 4000 // после ответа радуется столько, потом успокаивается

let buddyDoneTimer: Timer | undefined

// Талисман не должен мешать задаче: любая его ошибка глотается
function quiet(job: () => unknown): void {
  try {
    void Promise.resolve(job()).catch(() => undefined)
  } catch {
    // ничего
  }
}

async function setBuddy($: EngineInterface, m: BuddyMood) {
  buddyDoneTimer?.cancel()
  buddyDoneTimer = undefined
  await update($, buddyMood, () => m)
}

async function resetBuddy($: EngineInterface) {
  buddyDoneTimer?.cancel()
  buddyDoneTimer = undefined
  try {
    await update($, buddyTools, () => 0)
    await update($, buddyMood, () => 'idle' as BuddyMood)
  } catch {
    // талисман не должен мешать запуску
  }
}

// Ответ получен: радуется DONE_MS, потом снова в покой
async function buddyDone($: EngineInterface) {
  await setBuddy($, 'done')
  buddyDoneTimer = $.clock.after(DONE_MS, () => {
    quiet(() => setBuddy($, 'idle'))
  })
}

function runProps(r: Run) {
  const props: { color?: string; backgroundColor?: string } = {}
  if (r.color !== undefined) props.color = r.color
  if (r.backgroundColor !== undefined) props.backgroundColor = r.backgroundColor
  return props
}

async function buddyPicture($: EngineInterface, size: BuddySize): Promise<Run[][]> {
  return buddyRows(await read($, buddyMood), 0, await read($, buddyTools), size)
}

// ---------- полоса над полем ввода: действия, облачко, панель, календарь ----------
const ACT_MS: Record<BuddyAct, number> = { none: 0, wave: 1800, jump: 1200, sneeze: 1500, hatoff: 1800, throw: 1800, gift: 2000, wake: 1500, cheer: 1800, ouch: 1500 }
const CLICK_MS = 4000 // облачко после клика и снежка
const EVENT_MS = 4500 // облачко после ответа или прерывания
const GIFT_MS = 7000 // записка подарка
const IDLE_BUBBLE_MS = 8000 // реплика по нажатию на облачко
const WORK_TICK_MS = 5000 // обновление строки о работе
const SALUTE_MS = 6000
const WAVE_MS = 4500
const SNOWBALL_MS = 3000

let actTimer: Timer | undefined
let bubbleTimer: Timer | undefined
let workTimer: Timer | undefined
let sceneLock: Timer | undefined
let workStart = 0
let phraseSeed = 0
let lastSnowAt = -1e12 // время последнего нажатия снежка
let snowFreshAt = -1e12 // когда поставлен последний шар: появление играет только рядом с ним
// окно, в котором перерисовка еще показывает появление шара: задержка 1,5 с + сама анимация
const SNOW_FRESH_MS = 2600
const SNOW_GAP_MS = 700
const FINISH_LINES = ['Снеговик готов!', 'Второй пошел!', 'Вот и третий!'] as const
const BAND_FINISH_LINES = ['Четвертый, уже на плашке!', 'Пятый готов!', 'Шестой! Полный комплект.'] as const

function cancelBandTimers() {
  actTimer?.cancel()
  bubbleTimer?.cancel()
  workTimer?.cancel()
  sceneLock?.cancel()
  actTimer = bubbleTimer = workTimer = sceneLock = undefined
}

// Облачко: показать строку на время, потом убрать (остается обычная строка)
function say($: EngineInterface, text: string, ms: number) {
  bubbleTimer?.cancel()
  void update($, bubbleText, () => text).catch(() => undefined)
  bubbleTimer = $.clock.after(ms, () => {
    void update($, bubbleText, () => '').catch(() => undefined)
  })
}

// Действие талисмана играется один раз; свежий nonce перезапускает анимацию
async function playAct($: EngineInterface, act: BuddyAct, flip = false) {
  actTimer?.cancel()
  await update($, buddyNonce, n => n + 1)
  await update($, buddyFlip, () => flip)
  await update($, buddyAct, () => act)
  actTimer = $.clock.after(ACT_MS[act], () => {
    void update($, buddyAct, () => 'none' as BuddyAct).catch(() => undefined)
    void update($, buddyFlip, () => false).catch(() => undefined)
  })
}

// ---------- тепло, сон, реакции на работу, елка ----------
const WARM_DECAY_MS = 20000 // без нажатий тепло падает на уровень за столько
const SLEEP_MS = 4 * 60 * 1000 // тишина в плашке до сна
const THERMOS_MS = 5 * 60 * 1000 // задача идет так долго: достает термос
const OUCH_GAP_MS = 8000 // не чаще раза в 8 секунд
const REACT_MS = 4000
const TREE_FRESH_MS = 3000 // новая игрушка появляется только при перерисовке рядом с ответом

let pressTimes: number[] = []
let warmTimer: Timer | undefined
let sleepTimer: Timer | undefined
let thermosTimer: Timer | undefined
let pressActUntil = -1e12
let lastOuchAt = -1e12
let treeCount = 0
let treeFreshAt = -1e12
let treeFreshOn = false // метка новой игрушки держится до следующего ответа или перезапуска

const CHEER_LINES = ['Тесты зеленые!', 'Все прошло, ура!', 'Зеленое! Люблю зеленое.', 'Тесты проходят!'] as const
const RED_LINES = ['Тесты красные. Починим.', 'Упало. Разберемся.', 'Красное. Но мы его победим.', 'Тесты упали, бывает.'] as const
const OUCH_LINES = ['Ой. Бывает.', 'Не вышло. Попробуем иначе.', 'Ай. Ничего, дальше.', 'Команда споткнулась.'] as const

// Команда похожа на запуск тестов: границы слов, без учета регистра. Файлы вроде
// pytest.ini и jest.config.js, слова latest и echo test сюда не попадают.
const TEST_RUN = [
  /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test\b/i,
  /\bvitest\b(?!\.)/i,
  /\bjest\b(?!\.)/i,
  /\bpytest\b(?!\.)/i,
  /\bgo\s+test\b/i,
  /\bcargo\s+test\b/i,
  /\bdotnet\s+test\b/i,
  /\bgradlew?(?:\.bat)?\s+test\b/i,
  /\bmvn\s+test\b/i,
  /\bphpunit\b(?!\.)/i,
  /\brspec\b(?!\.)/i,
  /\bplugin\s+test\b/i,
] as const

export function isTestRun(command: string): boolean {
  return TEST_RUN.some(r => r.test(command))
}

// Итог вызова Bash или PowerShell: успех, сбой или прерван пользователем. Текст команды
// и вывод не хранятся и не показываются: только классификация.
export function toolOutcome(r: unknown): 'ok' | 'fail' | 'interrupted' | 'none' {
  if (typeof r !== 'object' || r === null) return 'none'
  const o = r as { deny?: unknown; isError?: unknown; result?: unknown; text?: unknown }
  if (typeof o.deny === 'string') return 'none'
  const rec = typeof o.result === 'object' && o.result !== null ? (o.result as { interrupted?: unknown }) : undefined
  const text = typeof o.text === 'string' ? o.text : ''
  if (rec?.interrupted === true || /interrupted|прерван/i.test(text)) return 'interrupted'
  return o.isError === true ? 'fail' : 'ok'
}

function armSleep($: EngineInterface) {
  sleepTimer?.cancel()
  sleepTimer = $.clock.after(SLEEP_MS, () => {
    quiet(async () => {
      // пока идет задача, он не спит
      if ((await read($, buddyMood)) === 'working') {
        armSleep($)
        return
      }
      await update($, asleep, () => true)
    })
  })
}

// Любое действие в плашке будит. Если у действия нет своей анимации, играет потягивание.
async function wakeUp($: EngineInterface, withAct: boolean) {
  const was = await read($, asleep)
  if (isOn) armSleep($)
  if (!was) return
  await update($, asleep, () => false)
  if (withAct) await playAct($, 'wake')
}

// Обертка для нажатий в плашке: будит и перезаводит таймер сна
async function hit<T>($: EngineInterface, fn: () => T, ownAct = false): Promise<Awaited<T>> {
  await wakeUp($, !ownAct).catch(() => undefined)
  return await fn()
}

async function noteWarmth($: EngineInterface) {
  const now = await $.clock.now()
  pressTimes = pressTimes.filter(t => now - t <= 20000)
  pressTimes.push(now)
  const c10 = pressTimes.filter(t => now - t <= 10000).length
  const level: 0 | 1 | 2 = pressTimes.length >= 8 ? 2 : c10 >= 3 ? 1 : 0
  const cur = await read($, warmth)
  if (level > cur) await update($, warmth, () => level)
  warmTimer?.cancel()
  warmTimer = $.clock.after(WARM_DECAY_MS, () => decayWarmth($))
}

function decayWarmth($: EngineInterface) {
  quiet(async () => {
    const cur = await read($, warmth)
    pressTimes = []
    if (cur <= 0) return
    const next: 0 | 1 | 2 = cur === 2 ? 1 : 0
    await update($, warmth, () => next)
    if (next > 0) warmTimer = $.clock.after(WARM_DECAY_MS, () => decayWarmth($))
  })
}

// Реакция на итог команды: тесты прошли, или команда упала. Только главный агент.
async function reactToTool($: EngineInterface, command: string, outcome: 'ok' | 'fail' | 'interrupted' | 'none') {
  if (outcome === 'none' || outcome === 'interrupted') return
  const test = isTestRun(command)
  if (outcome === 'ok' && !test) return
  const now = await $.clock.now()
  if (outcome === 'fail' && now - lastOuchAt < OUCH_GAP_MS) return
  // нажатие на талисмана важнее реакции
  if (now < pressActUntil) return
  await wakeUp($, false)
  if (outcome === 'ok') {
    await playAct($, 'cheer')
    say($, pick(CHEER_LINES, phraseSeed++), REACT_MS)
  } else {
    lastOuchAt = now
    await playAct($, 'ouch')
    say($, pick(test ? RED_LINES : OUCH_LINES, phraseSeed++), REACT_MS)
  }
}

// Число завершенных ответов для елки: целое не меньше нуля, порча дает 0
export function parseTree(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0
  return Math.max(0, Math.min(1e9, Math.floor(v)))
}

function treeLine(count: number): string | null {
  if (count === 12) return 'Звезда на елке!'
  if (count === 24) return 'Елка наряжена полностью!'
  if (count % 3 === 0 && count <= 24) return `На елке уже ${count} ${plural(count, 'игрушка', 'игрушки', 'игрушек')}`
  return null
}

// Сцена по кнопке на время. Пока идет предыдущая сцена от кнопки, новая игнорируется.
// Нажатия на талисмана и облачко сцену не трогают: перерисовка фона тормозит приложение.
function playScene($: EngineInterface, m: SceneMood, ms: number): boolean {
  if (sceneLock !== undefined) return false
  sceneLock = $.clock.after(ms, () => {
    sceneLock = undefined
  })
  showMood($, m, ms)
  return true
}

// Цикл нажатий на талисмана: волна, прыжок, волна, прыжок и каждое пятое особое
export function actForPress(n: number): BuddyAct {
  const p = (n - 1) % 5
  if (p < 4) return p % 2 === 0 ? 'wave' : 'jump'
  return Math.floor((n - 1) / 5) % 2 === 0 ? 'sneeze' : 'hatoff'
}

// Открытые дни из хранилища: любые неверные данные дают пустой список
export function parseOpened(v: unknown): number[] {
  if (!Array.isArray(v)) return []
  const days: number[] = []
  for (const d of v) {
    if (typeof d === 'number' && Number.isInteger(d) && d >= 0 && d < SEASON_DAYS && !days.includes(d)) days.push(d)
  }
  return days.sort((a, b) => a - b)
}

// Число шаров снеговиков из хранилища: целое от 0 до 18, любая порча дает 0
export function parseSnowmen(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0
  return Math.max(0, Math.min(18, Math.floor(v)))
}

// Списки открытых нарядов и гирлянд пересчитываются только когда меняется набор открытых дней
let unlockKey = ''
let outfitList: Outfit[] = [DEFAULT_OUTFIT]
let garlandList: GarlandMode[] = [DEFAULT_GARLAND]
function unlocked(opened: readonly number[]) {
  const key = opened.join(',')
  if (key !== unlockKey) {
    unlockKey = key
    outfitList = unlockedOutfits(opened)
    garlandList = unlockedGarlands(opened)
  }
  return { outfits: outfitList, garlands: garlandList }
}

function currentOutfit(opened: readonly number[], id: string): Outfit {
  return unlocked(opened).outfits.find(o => o.id === id) ?? DEFAULT_OUTFIT
}

function currentGarland(opened: readonly number[], g: GarlandMode): GarlandMode {
  return unlocked(opened).garlands.includes(g) ? g : DEFAULT_GARLAND
}

function isGarland(v: unknown): v is GarlandMode {
  return v === 'color' || v === 'warm' || v === 'aurora' || v === 'run' || v === 'candy' || v === 'ice'
}

// Календарь: в день открывается только подарок этого дня, один. Пропущенные дни
// пропадают. Возвращает день, который можно открыть сейчас, или null.
export function todayGift(today: number | null, opened: readonly number[]): number | null {
  return today !== null && !opened.includes(today) ? today : null
}

// Версия правил календаря. При смене правил открытое по старым правилам снимается:
// подарки, наряд и гирлянда возвращаются к началу (один раз).
const CALENDAR_VERSION = 2
async function migrateCalendar($: EngineInterface) {
  const v = await $.store.get('calendar').catch(() => undefined)
  if (v === CALENDAR_VERSION) return
  await $.store.set('opened', [])
  await $.store.set('outfit', DEFAULT_OUTFIT.id)
  await $.store.set('garland', DEFAULT_GARLAND)
  await $.store.set('calendar', CALENDAR_VERSION)
}

// Подтянуть сохраненное в атомы, чтобы отрисовка не ходила в хранилище
async function loadSaved($: EngineInterface) {
  await migrateCalendar($).catch(() => undefined)
  const opened = parseOpened(await $.store.get('opened').catch(() => undefined))
  const oid = await $.store.get('outfit').catch(() => undefined)
  const gm = await $.store.get('garland').catch(() => undefined)
  await update($, openedDays, () => opened)
  const tc = parseTree(await $.store.get('tree').catch(() => undefined))
  if (tc !== treeCount) {
    treeCount = tc
    $.ui.invalidate('ui.render')
  }
  const balls = parseSnowmen(await $.store.get('snowmen').catch(() => undefined))
  await update($, snowmen, () => balls)
  await update($, snowBack, () => Math.min(balls, 9))
  await update($, outfitId, () => currentOutfit(opened, typeof oid === 'string' ? oid : '').id)
  await update($, garlandMode, () => currentGarland(opened, isGarland(gm) ? gm : DEFAULT_GARLAND))
}

async function resetBand($: EngineInterface) {
  cancelBandTimers()
  try {
    await update($, buddyAct, () => 'none' as BuddyAct)
    await update($, buddyNonce, () => 0)
    await update($, buddyPresses, () => 0)
    await update($, bubbleText, () => '')
    await update($, workSecs, () => 0)
    await update($, controlsOpen, () => false)
    await update($, buddyFlip, () => false)
    lastSnowAt = -1e12
    snowFreshAt = -1e12
    pressTimes = []
    warmTimer?.cancel()
    sleepTimer?.cancel()
    thermosTimer?.cancel()
    pressActUntil = -1e12
    lastOuchAt = -1e12
    treeFreshAt = -1e12
    treeFreshOn = false
    await update($, warmth, () => 0 as 0 | 1 | 2)
    await update($, asleep, () => false)
    await update($, thermos, () => false)
    meltAt = -1e12
    meltTimer?.cancel()
    await loadSaved($)
    if (isOn) armSleep($)
  } catch {
    // полоса не должна мешать запуску
  }
}

function startWorkTimer($: EngineInterface) {
  workTimer?.cancel()
  void $.clock.now().then(n => {
    workStart = n
  })
  void update($, workSecs, () => 0).catch(() => undefined)
  workTimer = $.clock.every(WORK_TICK_MS, () => {
    quiet(async () => {
      const n = await $.clock.now()
      await update($, workSecs, () => Math.round((n - workStart) / 1000))
    })
  })
}

function stopWorkTimer() {
  workTimer?.cancel()
  workTimer = undefined
}

async function pressBuddy($: EngineInterface) {
  const n = (await read($, buddyPresses)) + 1
  await update($, buddyPresses, () => n)
  await noteWarmth($)
  const act = actForPress(n)
  pressActUntil = (await $.clock.now()) + ACT_MS[act]
  await playAct($, act)
  say($, pick(CLICK_PHRASES, n), CLICK_MS)
}

// Снежок: шары 1-9 строят трех снеговиков на фоне (одна перерисовка фона на шар),
// шары 10-18 трех снеговиков на плашке (фон не трогается); нажатие после 18-го
// убирает всех шестерых, дальше лепка идет заново.
async function pressSnowball($: EngineInterface) {
  const now = await $.clock.now()
  if (now - lastSnowAt < SNOW_GAP_MS) return
  lastSnowAt = now
  const n = await read($, snowmen)
  if (n < 18) {
    const total = n + 1
    const onBand = total > 9
    const k = onBand ? Math.floor((total - 10) / 3) : Math.floor(n / 3)
    snowFreshAt = now
    meltAt = -1e12 // новый шар отменяет показ тающих
    await $.store.set('snowmen', total)
    await playAct($, 'throw', !onBand && k % 2 === 0)
    const finish = onBand ? BAND_FINISH_LINES[total / 3 - 4] : FINISH_LINES[total / 3 - 1]
    say($, total % 3 === 0 ? (finish ?? 'Снеговик готов!') : pick(SNOWBALL_PHRASES, phraseSeed++), CLICK_MS)
    // сначала общий счет (фон его не читает), потом шары фона: ровно одна перерисовка фона
    await update($, snowmen, () => total)
    if (!onBand) await update($, snowBack, () => total)
    return
  }
  // все шесть готовы: это нажатие убирает всех, следующее начинает лепить заново
  await resetSnowmen($)
  await playAct($, 'jump')
  say($, 'Начинаем заново!', CLICK_MS)
}

// Сброс: снеговики на плашке и на фоне тают вместе. Счет обнуляется сразу, а отрисовка
// еще MELT_MS показывает прежних снеговиков с плавным исчезновением. Фон при этом
// перерисовывается один раз; полоса еще раз, когда все дотаяло (meltTick).
const MELT_MS = 2000
let meltAt = -1e12
let meltTotal = 0
let meltTimer: Timer | undefined
async function resetSnowmen($: EngineInterface) {
  const had = await read($, snowmen)
  if (had > 0) {
    meltTotal = had
    meltAt = await $.clock.now()
    meltTimer?.cancel()
    meltTimer = $.clock.after(MELT_MS + 50, () => {
      void update($, meltTick, n => n + 1).catch(() => undefined)
    })
  }
  await $.store.set('snowmen', 0)
  await update($, snowmen, () => 0)
  await update($, snowBack, () => 0)
}

async function pressBubble($: EngineInterface) {
  say($, pick(IDLE_PHRASES, phraseSeed++), IDLE_BUBBLE_MS)
}

// Подарок: открывается самый ранний из доступных дней
async function pressGift($: EngineInterface) {
  const now = new Date(await $.clock.now())
  const opened = await read($, openedDays)
  const day = todayGift(dayIndex(now), opened)
  if (day === null) return
  const gift = giftFor(day)
  if (gift === null) return
  const next = [...opened, day].sort((a, b) => a - b)
  await $.store.set('opened', next)
  await update($, openedDays, () => next)
  await playAct($, 'gift')
  if (gift.kind === 'outfit') {
    await $.store.set('outfit', gift.outfit.id)
    await update($, outfitId, () => gift.outfit.id)
    say($, `${gift.title}: ${gift.note}`, GIFT_MS)
  } else if (gift.kind === 'garland') {
    await $.store.set('garland', gift.garland)
    await update($, garlandMode, () => gift.garland)
    say($, `${gift.title}: ${gift.note}`, GIFT_MS)
  } else if (gift.kind === 'phrase') {
    say($, gift.phrase, GIFT_MS)
  } else {
    say($, `${gift.title}: ${gift.note}`, GIFT_MS)
    if (gift.effect === 'salute') playScene($, 'midnight', SALUTE_MS)
    else if (gift.effect === 'wave') playScene($, 'done', WAVE_MS)
    else playScene($, 'snowball', SNOWBALL_MS)
  }
}

async function cycleOutfit($: EngineInterface) {
  const opened = await read($, openedDays)
  const list = unlocked(opened).outfits
  const cur = await read($, outfitId)
  const i = list.findIndex(o => o.id === cur)
  const next = list[(i + 1) % list.length] ?? DEFAULT_OUTFIT
  await $.store.set('outfit', next.id)
  await update($, outfitId, () => next.id)
}

async function cycleGarland($: EngineInterface) {
  const opened = await read($, openedDays)
  const list = unlocked(opened).garlands
  const cur = await read($, garlandMode)
  const i = list.indexOf(cur)
  const next = list[(i + 1) % list.length] ?? DEFAULT_GARLAND
  await $.store.set('garland', next)
  await update($, garlandMode, () => next)
}

async function toggleGlow($: EngineInterface) {
  glowOn = !glowOn
  await $.store.set('glow', glowOn ? 'on' : 'off')
  $.ui.invalidate('ui.render')
}

async function toggleSound($: EngineInterface) {
  soundOn = !soundOn
  await $.store.set('sound', soundOn ? 'on' : 'off')
  if (isOn) {
    const look = await lookFor($)
    await $.theme.set(look).catch(() => undefined)
  }
  $.ui.invalidate('ui.render')
}

// Ширины в колонках, по которым полоса роняет элементы при нехватке места:
// сначала облачко, потом панель, значок панели, снежок и в самом конце снеговики
// плашки (их слепили нарочно, они важнее); подарок и талисман остаются.
// bubble здесь верхняя граница: облачко считается по длине своей строки.
export const BAND_WIDTH = { buddy: 9, gift: 5, snow: 5, toggle: 4, group: 56, reset: 20, bubble: 46, snowman: 7 } as const

export function bandLayout(
  columns: number,
  hasGift: boolean,
  isOpen: boolean,
  hasBubble: boolean,
  hasReset = false,
  bandSnow = 0,
  bubbleCols: number = BAND_WIDTH.bubble,
): { snowmen: boolean; bubble: boolean; controls: boolean; group: boolean; snow: boolean } {
  const width = (m: boolean, b: boolean, c: boolean, g: boolean, sn: boolean) => {
    const parts: number[] = [BAND_WIDTH.buddy]
    if (hasGift) parts.push(BAND_WIDTH.gift)
    if (sn) parts.push(BAND_WIDTH.snow)
    if (c) parts.push(BAND_WIDTH.toggle + (g ? BAND_WIDTH.group + (hasReset ? BAND_WIDTH.reset : 0) : 0))
    if (b) parts.push(Math.max(8, Math.min(BAND_WIDTH.bubble, bubbleCols)))
    if (m) for (let i = 0; i < bandSnow; i++) parts.push(BAND_WIDTH.snowman)
    return parts.reduce((a, x) => a + x, 0) + parts.length - 1
  }
  let snowmen = bandSnow > 0
  let bubble = hasBubble
  let controls = true
  let group = isOpen
  let snow = true
  if (width(snowmen, bubble, controls, group, snow) > columns) bubble = false
  if (width(snowmen, bubble, controls, group, snow) > columns) group = false
  if (width(snowmen, bubble, controls, group, snow) > columns) controls = false
  if (width(snowmen, bubble, controls, group, snow) > columns) snow = false
  if (width(snowmen, bubble, controls, group, snow) > columns) snowmen = false
  return { snowmen, bubble, controls, group, snow }
}

const USAGE =
  'Новогодняя тема: /winter on, /winter off или /winter auto (сама по датам, с 1 декабря по 14 января). ' +
  'Северное сияние на видеокарте: /winter glow on (по умолчанию включено) или /winter glow off (простой фон без шейдера). ' +
  'Талисман над полем ввода от сияния не зависит. Неизвестную цветовую схему шейдер считает темной.'

// Запасной талисман там, где нет Svg (терминал): обычные символы, ширина 11 колонок
const FALLBACK_COLUMNS = 11
const SPARK_COLOR: Record<BuddyMood, string> = { idle: '#e58a66', working: '#ffd27a', done: '#ffd27a', oops: '#8a8f98' }
const BULB_COLORS = ['#f2c230', '#e23a4a', '#36d07a', '#4a86f0', '#f2c230'] as const
const BULB_OFF = '#5d6f85'
const BUDDY_ALT: Record<BuddyMood, string> = {
  idle: 'Талисман-искорка в шапке и шарфе ждет, на гирлянде горят лампочки по числу вызовов',
  working: 'Талисман-искорка сосредоточенно работает, лучи светятся',
  done: 'Талисман-искорка радуется: задача выполнена, все лампочки горят',
  oops: 'Талисман-искорка потускнел: задача прервана',
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await loadFlags($)
    await update($, mood, () => 'idle' as SceneMood).catch(() => undefined)
    await $.command
      .register({ name: 'winter', description:
          'Новогодняя тема: /winter on, /winter off, /winter auto. /winter glow on рисует северное сияние на видеокарте, /winter glow off возвращает простой фон' })
      .catch(() => undefined)
    await apply($, false).catch(() => undefined)
    await armMidnight($).catch(() => undefined)
    dayTimer?.cancel()
    dayKey = await dayKeyNow($)
    dayTimer = $.clock.every(60 * 60 * 1000, () => {
      void apply($, false).catch(() => undefined)
      void armMidnight($).catch(() => undefined)
      // перерисовка только если сменился день сезона или подпись отсчета
      void dayKeyNow($).then(k => {
        if (k !== dayKey) {
          dayKey = k
          $.ui.invalidate('ui.render')
        }
      })
    })
    // талисман начинает с чистого листа
    await resetBuddy($)
    await resetBand($)
    return next(e)
  })

  on('command.run', { command: 'winter' }, async ($, e) => {
    const parts = e.args.trim().toLowerCase().split(/\s+/)
    const arg = parts[0] ?? ''
    if (arg === 'glow') {
      const v = parts[1]
      if (v !== 'on' && v !== 'off') {
        return { text: 'Северное сияние на видеокарте: /winter glow on или /winter glow off (простой фон).' }
      }
      glowOn = v === 'on'
      await $.store.set('glow', v)
      $.ui.invalidate('ui.render')
      return { text: v === 'on' ? 'Сияние на видеокарте включено.' : 'Сияние на видеокарте выключено: простой фон.' }
    }
    if (arg !== 'on' && arg !== 'off' && arg !== 'auto') {
      return { text: `${USAGE} Сейчас тема ${isOn ? 'включена' : 'выключена'}.` }
    }
    await $.store.set('mode', arg)
    const text = await apply($, true)
    return { text }
  })

  // Задача началась: сияние ярче, талисман берется за работу (только главный агент)
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      calmTimer?.cancel()
      await update($, mood, () => 'working' as SceneMood).catch(() => undefined)
      if (isOn) {
        try {
          await update($, buddyTools, () => 0)
          await setBuddy($, 'working')
          startWorkTimer($)
          await wakeUp($, true)
          thermosTimer?.cancel()
          thermosTimer = $.clock.after(THERMOS_MS, () => {
            quiet(() => update($, thermos, () => true))
          })
        } catch {
          // талисман не должен мешать задаче
        }
      }
    }
    return next(e)
  })

  // Задача закончилась: ответ даст волну света и радость, любая другая причина
  // даст покой фона и 'oops' у талисмана; задачи субагентов ничего не меняют
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined) {
      if (e.reason === 'answer') {
        // игрушка на елку: счетчик меняется до смены настроения, чтобы появиться в той же
        // единственной перерисовке фона, что и волна света
        if (isOn) {
          treeCount += 1
          treeFreshAt = await $.clock.now()
          treeFreshOn = true
          quiet(() => $.store.set('tree', treeCount))
        }
        showMood($, 'done', 4500)
      } else {
        calmTimer?.cancel()
        await update($, mood, () => 'idle' as SceneMood).catch(() => undefined)
      }
      if (isOn) {
        try {
          stopWorkTimer()
          thermosTimer?.cancel()
          await update($, thermos, () => false)
          await wakeUp($, true)
          if (e.reason === 'answer') {
            await buddyDone($)
            say($, treeLine(treeCount) ?? pick(DONE_PHRASES, phraseSeed++), EVENT_MS)
          } else {
            await setBuddy($, 'oops')
            say($, pick(OOPS_PHRASES, phraseSeed++), EVENT_MS)
          }
        } catch {
          // талисман не должен мешать задаче
        }
      }
    }
    return result
  })

  // Каждый вызов инструмента зажигает лампочку; по итогу команды Клодик радуется или
  // морщится (только главный агент; текст команды не хранится, только классификация)
  on('tool.call', async ($, e, next) => {
    const main = isOn && e.agentId === undefined
    if (main) quiet(() => update($, buddyTools, n => n + 1))
    const result = await next(e)
    if (main && (e.tool === 'Bash' || e.tool === 'PowerShell')) {
      const command = typeof e.command === 'string' ? e.command : ''
      quiet(() => reactToTool($, command, toolOutcome(result)))
    }
    return result
  })

  // Терминал: талисман вместо стандартного логотипа
  on('ui.render', { component: 'Welcome' }, async ($, e, next) => {
    if (!isOn) return next(e)
    try {
      const { Box, Text } = $.ui.resolve(e)
      const rows = await buddyPicture($, 'big')
      const model = e.props.model === '' ? '' : ` - ${e.props.model}`
      return (
        <Box flexDirection="column" paddingX={1}>
          {rows.map(runs => (
            <Text mono>
              {runs.map(r => (
                <Text {...runProps(r)}>{r.text}</Text>
              ))}
            </Text>
          ))}
          <Text dimColor>{`Claude Code v${e.props.version}${model}`}</Text>
        </Box>
      )
    } catch {
      return next(e)
    }
  })

  // Талисман над полем ввода: полоса AbovePrompt. На десктопе это ряд
  // [облачко] [подарок] [панель] [снежок] [Клодик]; на других поверхностях с Svg
  // (vscode, мобильное) только рисунок. Терминал Svg не рисует, там полосу не трогаем.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // таблица элементов терминала без Svg (в рабочем движке имя все равно есть,
    // но рисует пустой фрагмент), поэтому решаем по поверхности
    if (!isOn || e.props.hasSurvey || e.surface === 'terminal') return next(e)
    try {
      const m = await read($, buddyMood)
      const tools = await read($, buddyTools)
      const act = await read($, buddyAct)
      const nonce = await read($, buddyNonce)
      const flip = await read($, buddyFlip)
      const opened = await read($, openedDays)
      const outfit = currentOutfit(opened, await read($, outfitId))
      const garland = currentGarland(opened, await read($, garlandMode))
      const warm = await read($, warmth)
      const sleeping = await read($, asleep)
      const hasThermos = await read($, thermos)
      const source = buddySvg({ mood: m, tools, outfit, garland, act, nonce, flip, warmth: warm, sleep: sleeping, thermos: hasThermos })

      if (e.surface !== 'desktop') {
        const { Box, Svg } = $.ui.resolve(e)
        return (
          <Box justifyContent="flex-end" paddingRight={2}>
            <Svg source={source} alt={BUDDY_ALT[m]} height={56} width={60} />
          </Box>
        )
      }

      const { Box, Button, Svg } = $.ui.resolve(e)
      const nowMs = await $.clock.now()
      const now = new Date(nowMs)
      const giftDay = todayGift(dayIndex(now), opened)
      const waiting = giftDay === null ? [] : [giftDay]
      const isOpen = await read($, controlsOpen)
      const secs = await read($, workSecs)
      const event = await read($, bubbleText)
      const line = event !== '' ? event : m === 'working' ? workingPhrase(tools, secs) + (hasThermos ? ', с термосом' : '') : countdownPhrase(now)
      const realBalls = await read($, snowmen)
      await read($, meltTick)
      const melting = nowMs - meltAt < MELT_MS
      const balls = melting ? meltTotal : realBalls
      const bandBalls = Math.max(0, balls - 9)
      const bandCount = Math.ceil(bandBalls / 3)
      // Панель настроек стоит над значками в том же ряду, рядом с Клодиком: вместе они не
      // выше его самого, поэтому плашка при открытии не меняет высоту и не прыгает.
      // Открывается панель всегда; если ей не хватает ширины рядом со снеговиками плашки,
      // снеговики на время скрываются и возвращаются, когда панель закрыта.
      const fit = bandLayout(e.props.bodyColumns, waiting.length > 0, false, line !== '', false, bandCount, line.length + 2)
      const show = { ...fit, group: isOpen && fit.controls }
      const panelCols = BAND_WIDTH.group + (realBalls > 0 ? BAND_WIDTH.reset : 0)
      const showSnowmen =
        fit.snowmen && !(show.group && BAND_WIDTH.buddy + 1 + panelCols + bandCount * (BAND_WIDTH.snowman + 1) > e.props.bodyColumns)

      return (
        <Box justifyContent="space-between" alignItems="flex-end" paddingRight={2}>
          <Box gap={1} alignItems="flex-end">
            {showSnowmen
              ? [0, 1, 2].map(k => {
                  const stage = Math.max(0, Math.min(3, bandBalls - k * 3))
                  if (stage === 0) return null
                  const fresh = !melting && nowMs - snowFreshAt < SNOW_FRESH_MS && Math.floor((balls - 10) / 3) === k
                  return (
                    <Svg
                      source={snowmanSvg(stage as 1 | 2 | 3, k as 0 | 1 | 2, outfit.hat, fresh, balls, melting)}
                      alt={`Снеговик на плашке ${k + 1}, этап ${stage}`}
                      height={56}
                      width={44}
                    />
                  )
                })
              : null}
          </Box>
          <Box gap={1} alignItems="flex-end">
          {/* gap поднимает ряд кнопок панели над значками */}
          <Box flexDirection="column" alignItems="flex-end" gap="md">
          {show.group ? (
            <Box gap={1} justifyContent="flex-end">
                  <Button key="glow" onPress={() => hit($, () => toggleGlow($))}>{`Сияние: ${glowOn ? 'вкл' : 'выкл'}`}</Button>
                  <Button key="salute" onPress={() => hit($, () => void playScene($, 'midnight', SALUTE_MS))}>Салют</Button>
                  <Button key="wave" onPress={() => hit($, () => void playScene($, 'done', WAVE_MS))}>Волна</Button>
                  <Button key="outfit" onPress={() => hit($, () => cycleOutfit($))}>Наряд</Button>
                  <Button key="garland" onPress={() => hit($, () => cycleGarland($))}>Гирлянда</Button>
                  <Button key="sound" onPress={() => hit($, () => toggleSound($))}>{`Звук: ${soundOn ? 'вкл' : 'выкл'}`}</Button>
                  {realBalls > 0 ? (
                    <Button key="snowmen" onPress={() => hit($, () => resetSnowmen($))}>
                      Снеговики: убрать
                    </Button>
                  ) : null}
                </Box>
          ) : null}
          <Box gap={1} alignItems="center" justifyContent="flex-end">
          {show.bubble ? (
            <Button key="bubble" plain dimColor onPress={() => hit($, () => pressBubble($))}>
              {line}
            </Button>
          ) : null}
          {waiting.length > 0 ? (
            <Button key="gift" plain label="Подарок" onPress={() => hit($, () => pressGift($), true)}>
              <Box gap={1} alignItems="center">
                <Svg source={giftBoxSvg('closed')} alt="Подарок ждет" height={22} width={22} />
              </Box>
            </Button>
          ) : null}
          {show.controls ? (
            <Box gap={1} alignItems="center">
              <Button key="controls" plain label="Настройки" onPress={() => hit($, () => update($, controlsOpen, o => !o))}>
                <Svg source={snowflakeSvg()} alt="Настройки темы" height={22} width={22} />
              </Button>
            </Box>
          ) : null}
          {show.snow ? (
            <Button key="snowball" plain label="Снежок" onPress={() => hit($, () => pressSnowball($), true)}>
              <Svg source={snowballSvg()} alt="Снежок" height={22} width={22} />
            </Button>
          ) : null}
          </Box>
          </Box>
          <Button key="buddy" plain label="Клодик" onPress={() => hit($, () => pressBuddy($), true)}>
            <Svg source={source} alt={sleeping ? 'Талисман-искорка спит' : BUDDY_ALT[m]} height={56} width={60} />
          </Button>
          </Box>
        </Box>
      )
    } catch {
      return next(e)
    }
  })

  // Ячейка рядом с полем ввода. Где есть Svg, талисман стоит над полем и здесь
  // ничего не рисуется. Где Svg нет (терминал): тихая запасная фигурка из символов.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (!isOn || e.surface !== 'terminal') return next(e)
    try {
      const { Box, Text } = $.ui.resolve(e)
      if (e.props.maxColumns < FALLBACK_COLUMNS) return <Box />
      const m = await read($, buddyMood)
      const tools = await read($, buddyTools)
      const lit = m === 'done' ? 5 : m === 'oops' ? 0 : Math.min(tools, 5)
      return (
        <Box>
          <Text color={SPARK_COLOR[m]}>{'✦ '}</Text>
          {BULB_COLORS.map((c, i) => (
            <Text color={i < lit ? c : BULB_OFF}>{i < 4 ? '● ' : '●'}</Text>
          ))}
        </Box>
      )
    } catch {
      return next(e)
    }
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.props.plugin !== 'winter-theme' || e.props.scene !== SCENE) {
      return next(e)
    }
    const elements = $.ui.resolve(e)
    if (!('Svg' in elements)) {
      return next(e)
    }
    const { Svg } = elements
    const m = await read($, mood)
    // Снеговики на снегу. Фон читает только число шаров (и цвет шарфа, пока виден второй
    // снеговик), но не атомы полосы: нажатия на полосу фон не перерисовывают.
    const backBalls = await read($, snowBack)
    const backNow = await $.clock.now()
    const melt = backNow - meltAt < MELT_MS
    const balls = melt ? Math.min(meltTotal, 9) : backBalls
    const fresh = !melt && balls > 0 && backNow - snowFreshAt < SNOW_FRESH_MS
    const scarf = balls > 3 ? currentOutfit(await read($, openedDays), await read($, outfitId)).scarf : undefined

    // Елка: счетчик ответов лежит в обычной переменной и попадает в рисунок вместе со сменой
    // настроения на done, поэтому за ответ фон перерисовывается один раз. Появление новой
    // игрушки помечается только пока игрушка действительно нарисована (при 25-м ответе и
    // дальше рисунок не меняется). С сиянием метка держится до следующего ответа, чтобы
    // рисунок не менялся второй раз, когда настроение вернется в покой.
    const useGlow = 'Shader' in elements && glowOn
    const newOrnament = treeCount >= 1 && treeCount <= 24
    const treeIsFresh = newOrnament && (useGlow ? treeFreshOn : backNow - treeFreshAt < TREE_FRESH_MS)
    const tree = { count: treeCount, fresh: treeIsFresh }

    // С сиянием на GPU рисунок один и тот же в покое, при работе и после ответа: сияние
    // и волну света дает шейдер, который приложение плавно меняет без перезагрузки рисунка.
    // Свой рисунок меняют только салют и снежок (редкие эффекты) и появление игрушек и шаров.
    const calm = useGlow
    const svgMood: SceneMood = useGlow && m !== 'midnight' && m !== 'snowball' ? 'idle' : m
    const svg = (
      <Svg
        source={sceneSvg(svgMood, null, melt ? { balls, fresh, scarf, melt, tree, calm } : { balls, fresh, scarf, tree, calm })}
        alt="Зимняя ночь: ельник, северное сияние над избушкой с теплым окном и луна над лесом"
      />
    )

    // Шейдер рисует только сияние и включен, пока не сказано /winter glow off.
    // Цветовую схему событие дает лишь через overrideColorScheme, а мы ее не задаем:
    // неизвестная схема считается темной. Значения только energy, pulse и day.
    if (!useGlow || !('Shader' in elements)) {
      return svg
    }
    const { Shader } = elements
    return (
      <Shader
        module="./aurora.ts"
        values={{
          energy: m === 'working' || m === 'midnight' ? 1 : 0,
          pulse: m === 'done' ? 1 : 0,
          day: e.props.overrideColorScheme === 'light' ? 1 : 0,
        }}
      >
        {svg}
      </Shader>
    )
  })
}
