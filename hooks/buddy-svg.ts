// Талисман-искорка в вязаной шапке и шарфе: отдельный SVG для полосы над полем ввода.
// Прозрачный фон, пять лампочек гирлянды над шапкой, ноги стоят на нижнем крае
// рамки (будто на верхней кромке поля ввода). Чистый вектор, без <use> и ссылок
// наружу, только локальные url(#градиент). Чистые функции, без Date и Math.random.
//
// Рисунок зависит от настроения, числа вызванных инструментов, наряда, режима
// гирлянды и разового действия (act). Действие играется один раз поверх
// настроения и заканчивается в обычной позе; nonce лишь делает исходник разным
// у двух одинаковых действий подряд, чтобы приложение перезапустило анимацию.

import type { BuddyMood } from './buddy'
import type { Extra, GarlandMode, Outfit } from './gifts'

export type BuddyAct = 'none' | 'wave' | 'jump' | 'sneeze' | 'hatoff' | 'throw' | 'gift' | 'wake' | 'cheer' | 'ouch'
export type BuddyLook = {
  mood: BuddyMood
  tools: number
  outfit: Outfit
  garland: GarlandMode
  act: BuddyAct
  nonce: number
  // зеркало: бросок снежка вправо (только для действия throw)
  flip?: boolean
  // тепло от поглаживаний: 0 обычный, 1 румянец, 2 сияющий и довольный
  warmth?: 0 | 1 | 2
  // спит: глаза закрыты, дышит, плывут «z», гирлянда притушена
  sleep?: boolean
  // термос в руках, пока задача идет долго
  thermos?: boolean
  // подглядывает в поле ввода: наклонился и смотрит вниз
  peek?: boolean
}

export const BUDDY_SVG_WIDTH = 150
export const BUDDY_SVG_HEIGHT = 140

// Центр талисмана в рамке: ноги (низ при y=38 от центра) на нижнем крае
const CX = 75
const CY = 102

const BULB_OFF = '#5d6f85'
const INK = '#2a1a14'
const RIM = '#8aa4c0' // тонкий холодный контур, чтобы белое не терялось на светлом фоне

const GARLAND_COLORS: Record<GarlandMode, readonly string[]> = {
  color: ['#f2c230', '#e23a4a', '#36d07a', '#4a86f0', '#f2c230'],
  warm: ['#ffe2a8'],
  aurora: ['#2be38a', '#29c7d6', '#7b6cf0', '#29c7d6', '#2be38a'],
  run: ['#f2c230', '#e23a4a', '#36d07a', '#4a86f0', '#f2c230'],
  candy: ['#e23a4a', '#f6f7fb'],
  ice: ['#bfe6ff', '#8fd0ff', '#e9f6ff'],
}

// ---------- цвета ----------
// Приглушение к серому для 'oops': только для цветов наряда вида #rrggbb
function mute(c: string): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(c)) return c
  const ch = (i: number, g: number) => {
    const v = parseInt(c.slice(i, i + 2), 16)
    return Math.round(v * 0.4 + g * 0.6)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${ch(1, 0x8a)}${ch(3, 0x8f)}${ch(5, 0x98)}`
}

function paint(o: Outfit, muted: boolean): Outfit {
  if (!muted) return o
  return {
    ...o,
    hat: mute(o.hat),
    hatBand: mute(o.hatBand),
    hatStripe: mute(o.hatStripe),
    scarf: mute(o.scarf),
    scarfShade: mute(o.scarfShade),
  }
}

const DEFS =
  `<defs>` +
  `<radialGradient id="body" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f2a27f"/><stop offset=".55" stop-color="#d97757"/><stop offset="1" stop-color="#b85c3e"/></radialGradient>` +
  `<radialGradient id="bodyDim" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#b9a49a"/><stop offset="1" stop-color="#7d6a62"/></radialGradient>` +
  `<radialGradient id="warm"><stop offset="0" stop-color="#ffcf70" stop-opacity=".7"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="soft"><stop offset="0" stop-color="#ffd9a8" stop-opacity=".45"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/></radialGradient>` +
  `</defs>`

// ---------- CSS: общее, по настроению, по действию ----------
const CSS_BASE =
  `.bob{animation:bob 5s ease-in-out infinite alternate}` +
  `.eyes{transform-box:fill-box;transform-origin:center;animation:blink 6s ease-in-out infinite}` +
  `@keyframes bob{from{transform:translateY(0)}to{transform:translateY(1px)}}` +
  `@keyframes blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}`

const CSS_MOOD: Record<BuddyMood, string> = {
  idle: '',
  working:
    `.sway{animation:sway 4s ease-in-out infinite alternate}` +
    `.breathe{transform-box:fill-box;transform-origin:center;animation:breathe 4s ease-in-out infinite alternate}` +
    `@keyframes sway{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}` +
    `@keyframes breathe{from{opacity:.55;transform:scale(.96)}to{opacity:1;transform:scale(1.04)}}`,
  done:
    `.hop{animation:hop .9s ease-out 1 both}` +
    `.spk{animation:fade 1s ease-out .3s 1 both}` +
    `@keyframes hop{0%{transform:translateY(0)}35%{transform:translateY(-6px)}70%{transform:translateY(0)}85%{transform:translateY(-1.5px)}100%{transform:translateY(0)}}` +
    `@keyframes fade{from{opacity:0}to{opacity:1}}`,
  oops: '',
}

// Лицо прячется и заменяется веселым на время действия
const CSS_HAPPY =
  `.hap{opacity:0}` +
  `@keyframes fo{0%{opacity:1}6%,88%{opacity:0}100%{opacity:1}}` +
  `@keyframes hp{0%{opacity:0}6%,88%{opacity:1}100%{opacity:0}}`

const CSS_ACT: Record<BuddyAct, string> = {
  none: '',
  wave:
    CSS_HAPPY +
    `.a-wave .face{animation:fo 1.8s 1}.a-wave .hap{animation:hp 1.8s 1}` +
    `.a-wave .armR{animation:wv 1.8s ease-in-out 1}` +
    `@keyframes wv{0%{transform:rotate(0)}8%{transform:rotate(-55deg)}20%{transform:rotate(-25deg)}32%{transform:rotate(-55deg)}44%{transform:rotate(-25deg)}56%{transform:rotate(-55deg)}68%{transform:rotate(-25deg)}85%{transform:rotate(-20deg)}100%{transform:rotate(0)}}`,
  jump:
    CSS_HAPPY +
    `.a-jump .face{animation:fo 1.2s 1}.a-jump .hap{animation:hp 1.2s 1}` +
    `.a-jump .bd{transform-origin:0 38px;animation:jp 1.2s ease-out 1}` +
    `@keyframes jp{0%{transform:translateY(0) scale(1,1)}14%{transform:translateY(0) scale(1.08,.9)}40%{transform:translateY(-12px) scale(.96,1.05)}68%{transform:translateY(0) scale(.97,1.04)}78%{transform:translateY(0) scale(1.1,.88)}100%{transform:translateY(0) scale(1,1)}}`,
  sneeze:
    `.a-sneeze .bd{transform-origin:0 38px;animation:sn 1.5s ease-in-out 1}` +
    `.pf{opacity:0;animation:pf .7s ease-out .66s 1}` +
    `@keyframes sn{0%{transform:rotate(0)}30%{transform:rotate(-9deg)}44%{transform:rotate(-9deg)}54%{transform:rotate(7deg) translateY(2px)}70%{transform:rotate(-1deg)}100%{transform:rotate(0)}}` +
    `@keyframes pf{0%{opacity:0;transform:translateX(0)}15%{opacity:.95}100%{opacity:0;transform:translateX(34px)}}`,
  hatoff:
    `.a-hatoff .hatg{transform-origin:0 -14px;animation:ho 1.8s ease-in-out 1}` +
    `@keyframes ho{0%{transform:translateY(0) rotate(0)}25%{transform:translateY(-22px) rotate(-22deg)}60%{transform:translateY(-22px) rotate(-22deg)}80%{transform:translateY(-3px) rotate(4deg)}100%{transform:translateY(0) rotate(0)}}`,
  throw:
    `.a-throw .bd{transform-origin:0 38px;animation:tl 1.8s ease-in-out 1}` +
    `.a-throw .armL{animation:ta 1.8s ease-in-out 1}` +
    `.tb{opacity:0;animation:tb 1.8s ease-in 1}` +
    `@keyframes tl{0%{transform:rotate(0)}25%{transform:rotate(-6deg)}52%{transform:rotate(4deg)}75%{transform:rotate(0)}100%{transform:rotate(0)}}` +
    `@keyframes ta{0%{transform:rotate(0)}25%{transform:rotate(-40deg)}52%{transform:rotate(60deg)}70%{transform:rotate(60deg)}100%{transform:rotate(0)}}` +
    `@keyframes tb{0%,51%{opacity:0;transform:translate(0,0)}53%{opacity:1;transform:translate(0,0)}100%{opacity:1;transform:translate(-105px,-115px)}}`,
  wake:
    CSS_HAPPY +
    `.a-wake .face{animation:fo 1.5s 1}.a-wake .hap{animation:hp 1.5s 1}` +
    `.a-wake .bd{transform-origin:0 38px;animation:wk 1.5s ease-out 1}` +
    `@keyframes wk{0%{transform:scale(1,1)}35%{transform:scale(.96,1.08)}70%{transform:scale(1.02,.98)}100%{transform:scale(1,1)}}`,
  cheer:
    CSS_HAPPY +
    `.a-cheer .face{animation:fo 1.8s 1}.a-cheer .hap{animation:hp 1.8s 1}` +
    `.a-cheer .armR{animation:cr 1.8s ease-in-out 1}.a-cheer .armL{animation:cl 1.8s ease-in-out 1}` +
    `.a-cheer .bd{transform-origin:0 38px;animation:cj 1.8s ease-out 1}` +
    `.cf{opacity:0;animation:cf 1.2s ease-out .25s 1}` +
    `@keyframes cr{0%{transform:rotate(0)}12%{transform:rotate(-68deg)}35%{transform:rotate(-58deg)}55%{transform:rotate(-70deg)}80%{transform:rotate(-62deg)}100%{transform:rotate(0)}}` +
    `@keyframes cl{0%{transform:rotate(0)}12%{transform:rotate(68deg)}35%{transform:rotate(58deg)}55%{transform:rotate(70deg)}80%{transform:rotate(62deg)}100%{transform:rotate(0)}}` +
    `@keyframes cj{0%{transform:translateY(0)}20%{transform:translateY(-5px)}40%{transform:translateY(0)}60%{transform:translateY(-4px)}80%{transform:translateY(0)}100%{transform:translateY(0)}}` +
    `@keyframes cf{0%{opacity:0;transform:translateX(0)}15%{opacity:1}100%{opacity:0;transform:translateX(40px)}}`,
  ouch:
    CSS_HAPPY +
    `.a-ouch .face{animation:fo 1.5s 1}.a-ouch .hap{animation:hp 1.5s 1}` +
    `.a-ouch .bd{transform-origin:0 38px;animation:ou 1.5s ease-out 1}` +
    `@keyframes ou{0%{transform:scale(1,1) rotate(0)}10%{transform:translateY(2px) scale(.94,.92) rotate(-3deg)}30%{transform:translateY(1px) scale(.97,.95) rotate(2deg)}55%{transform:translateY(0) scale(.98,.98) rotate(-1deg)}100%{transform:scale(1,1) rotate(0)}}`,
  gift:
    CSS_HAPPY +
    `.a-gift .face{animation:fo 2s 1}.a-gift .hap{animation:hp 2s 1}` +
    `.gf{opacity:0;animation:gp 2s ease-out 1}` +
    `.gl{transform-box:fill-box;transform-origin:center;animation:gl 2s ease-out 1}` +
    `.gs{opacity:0;animation:gs 1s ease-out 1}` +
    `@keyframes gp{0%,8%{opacity:0;transform:scale(0)}24%{opacity:1;transform:scale(1.15)}32%{opacity:1;transform:scale(1)}88%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.9)}}` +
    `@keyframes gl{0%,40%{transform:translateY(0) rotate(0)}48%{transform:translateY(-9px) rotate(-12deg)}60%{transform:translateY(0) rotate(0)}100%{transform:translateY(0) rotate(0)}}` +
    `@keyframes gs{0%{opacity:0;transform:translateY(0)}25%{opacity:1}100%{opacity:0;transform:translateY(-26px)}}`,
}


const CSS_BREATHE =
  `.breathe{transform-box:fill-box;transform-origin:center;animation:breathe 4s ease-in-out infinite alternate}` +
  `@keyframes breathe{from{opacity:.55;transform:scale(.96)}to{opacity:1;transform:scale(1.04)}}`

// Поглаживание: сердечко поднимается над головой при каждом нажатии на втором уровне тепла
const CSS_HEART =
  `.ht{opacity:0;animation:ht 1.6s ease-out 1}` +
  `@keyframes ht{0%{opacity:0;transform:translateY(0) scale(.5)}25%{opacity:1}100%{opacity:0;transform:translateY(-24px) scale(1.1)}}`

// Сон: медленное дыхание и плывущие «z»
const CSS_SLEEP =
  `.slp{transform-origin:0 38px;animation:slp 4.5s ease-in-out infinite alternate}` +
  `.zz{opacity:.85;animation:zz 3.6s ease-out infinite}` +
  `.z2{animation-delay:-1.8s}` +
  `@keyframes slp{from{transform:scale(1,.985)}to{transform:scale(1,1.02)}}` +
  `@keyframes zz{0%{opacity:0;transform:translate(0,4px)}25%{opacity:.9}100%{opacity:0;transform:translate(8px,-16px)}}`

const CSS_STEAM =
  `.stm{animation:stm 3s ease-in-out infinite}` +
  `@keyframes stm{0%{opacity:.85;transform:translateY(0)}100%{opacity:0;transform:translateY(-7px)}}`

const CSS_RUN =
  `.rb{animation:run 2.5s ease-in-out infinite}` +
  `@keyframes run{0%,100%{opacity:.5}20%{opacity:1}40%{opacity:.5}}`

const CSS_END = `@media (prefers-reduced-motion: reduce){*{animation:none!important}}`

// ---------- детали ----------
// Лучи: боковые (90 и 270 градусов) это руки, они в своих группах для действий;
// у перчаток на конце лучей по кружку цвета шарфа
function rays(fill: string, from: number, len: number, mitten: string | null): string {
  const tip = from + len
  const rect = `<rect x="-5" y="${-tip}" width="10" height="${len}" rx="5"/>`
  const mit =
    mitten === null
      ? ''
      : `<circle cx="0" cy="${-tip - 2}" r="6.5" fill="${mitten}"/><ellipse cx="5.5" cy="${-tip + 3}" rx="2.6" ry="3.6" fill="${mitten}"/>`
  const plain = [0, 45, 135, 225, 315]
    .map(d => (d === 0 ? rect : `<g transform="rotate(${d})">${rect}</g>`))
    .join('')
  return (
    `<g fill="${fill}">${plain}` +
    `<g class="armR"><g transform="rotate(90)">${rect}${mit}</g></g>` +
    `<g class="armL"><g transform="rotate(270)">${rect}${mit}</g></g></g>`
  )
}

const FEET = `<ellipse cx="-11" cy="33" rx="8" ry="5" fill="#8a3f28"/><ellipse cx="11" cy="33" rx="8" ry="5" fill="#8a3f28"/>`

function scarfSvg(o: Outfit): string {
  const bow =
    o.extra === 'bow'
      ? `<path d="M0 25L-10 18L-10 31ZM0 25L10 18L10 31Z" fill="#e23a4a" stroke="${RIM}" stroke-width=".5" stroke-opacity=".6"/><circle cx="0" cy="25" r="2.8" fill="#b81f33"/>`
      : ''
  return (
    `<path d="M-26 14Q0 26 26 14L24 25Q0 36 -24 25Z" fill="${o.scarfShade}" stroke="${RIM}" stroke-width=".6" stroke-opacity=".5"/>` +
    `<path d="M12 22L26 20L30 37L22 34L17 38Z" fill="${o.scarf}" stroke="${RIM}" stroke-width=".6" stroke-opacity=".5"/>` +
    `<path d="M-26 14Q0 26 26 14" stroke="${o.scarf}" stroke-width="5" fill="none" stroke-linecap="round"/>` +
    bow
  )
}

function star(cx: number, cy: number, r: number): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.45
    pts.push(`${Math.round((cx + Math.cos(a) * rr) * 10) / 10} ${Math.round((cy + Math.sin(a) * rr) * 10) / 10}`)
  }
  return `<path d="M${pts.join('L')}Z" fill="#f2c230" stroke="#b8860b" stroke-width=".6"/>`
}

// Шапка вместе с аксессуаром: одна группа, чтобы действие hatoff снимало все целиком
function hatSvg(o: Outfit): string {
  const x: Extra = o.extra
  const rim = `stroke="${RIM}" stroke-width=".8" stroke-opacity=".75"`
  const antlers =
    x === 'antlers'
      ? `<g stroke="#8a5a2b" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M-14 -40L-20 -58M-19 -54L-27 -56M-17 -48L-24 -47"/><path d="M14 -40L20 -58M19 -54L27 -56M17 -48L24 -47"/></g>`
      : ''
  const santa = x === 'santa'
  const dome = santa
    ? `<path d="M-27 -14Q-30 -48 4 -52Q32 -54 42 -32L27 -14Z" fill="${o.hat}"/>`
    : `<path d="M-27 -14Q-24 -44 0 -44Q24 -44 27 -14Z" fill="${o.hat}"/>`
  const stripe = santa
    ? ''
    : `<path d="M-20 -30Q0 -38 20 -30" stroke="${o.hatStripe}" stroke-width="4" fill="none" stroke-linecap="round"/>`
  const band = `<rect x="-30" y="-20" width="60" height="11" rx="5.5" fill="${o.hatBand}" ${rim}/>`
  let mid = ''
  if (x === 'star') mid = star(0, -31, 6.5)
  if (x === 'holly')
    mid =
      `<path d="M8 -14Q14 -24 22 -18Q16 -11 8 -14Z" fill="#2f8f57"/><path d="M12 -13Q20 -9 26 -15Q20 -21 12 -13Z" fill="#247345"/>` +
      `<circle cx="13" cy="-13" r="2.6" fill="#d7263d"/><circle cx="17" cy="-10" r="2.6" fill="#d7263d"/><circle cx="10" cy="-9" r="2.6" fill="#b81f33"/>`
  if (x === 'earmuffs')
    mid =
      `<path d="M-29 -16Q0 -74 29 -16" stroke="#5d6f85" stroke-width="2" fill="none" stroke-linecap="round"/>` +
      `<circle cx="-30" cy="-14" r="8.5" fill="${o.scarf}" ${rim}/><circle cx="30" cy="-14" r="8.5" fill="${o.scarf}" ${rim}/>` +
      `<circle cx="-32" cy="-16" r="2.4" fill="#fff" opacity=".35"/><circle cx="28" cy="-16" r="2.4" fill="#fff" opacity=".35"/>`
  let top: string
  if (x === 'crown')
    top = `<path d="M-10 -43L-11 -56L-5 -49L0 -59L5 -49L11 -56L10 -43Z" fill="#f2c230" stroke="#b8860b" stroke-width="1" stroke-linejoin="round"/><circle cx="0" cy="-49" r="1.6" fill="#e23a4a"/>`
  else if (santa) top = `<circle cx="41" cy="-30" r="8" fill="${o.hatBand}" ${rim}/>`
  else top = `<circle cx="0" cy="-47" r="8" fill="${o.hatBand}" ${rim}/>`
  return `<g class="hatg">${antlers}${dome}${stripe}${band}${mid}${top}</g>`
}

function glasses(o: Outfit): string {
  if (o.extra !== 'glasses') return ''
  return (
    `<g fill="#ffffff" fill-opacity=".14" stroke="#3b4a5a" stroke-width="1.2">` +
    `<circle cx="-10" cy="-1" r="7"/><circle cx="10" cy="-1" r="7"/></g>` +
    `<path d="M-3 -1H3M-17 -2L-22 -4M17 -2L22 -4" stroke="#3b4a5a" stroke-width="1.2" fill="none" stroke-linecap="round"/>`
  )
}

// Веселое лицо: накладывается на время действий
const HAPPY =
  `<g class="hap"><path d="M-14 0Q-10 -6 -6 0M6 0Q10 -6 14 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
  `<ellipse cx="-17" cy="7" rx="5" ry="3" fill="#f08a80" opacity=".8"/><ellipse cx="17" cy="7" rx="5" ry="3" fill="#f08a80" opacity=".8"/>` +
  `<path d="M-5 6Q0 13 5 6Z" fill="${INK}"/></g>`

const FACE: Record<BuddyMood, string> = {
  idle:
    `<g class="eyes"><ellipse cx="-10" cy="-1" rx="3.6" ry="5.2" fill="${INK}"/><ellipse cx="10" cy="-1" rx="3.6" ry="5.2" fill="${INK}"/>` +
    `<circle cx="-8.8" cy="-2.8" r="1.3" fill="#fff"/><circle cx="11.2" cy="-2.8" r="1.3" fill="#fff"/></g>` +
    `<ellipse cx="-17" cy="7" rx="4.5" ry="2.8" fill="#f08a80" opacity=".7"/><ellipse cx="17" cy="7" rx="4.5" ry="2.8" fill="#f08a80" opacity=".7"/>` +
    `<path d="M-4 7Q0 10 4 7" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  working:
    `<ellipse cx="-10" cy="1" rx="3.6" ry="4.2" fill="${INK}"/><ellipse cx="10" cy="1" rx="3.6" ry="4.2" fill="${INK}"/>` +
    `<path d="M-14 -7L-6 -7M14 -7L6 -7" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M-3 9H3" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
  done:
    `<path d="M-14 0Q-10 -6 -6 0M6 0Q10 -6 14 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
    `<ellipse cx="-17" cy="7" rx="5" ry="3" fill="#f08a80" opacity=".8"/><ellipse cx="17" cy="7" rx="5" ry="3" fill="#f08a80" opacity=".8"/>` +
    `<path d="M-5 6Q0 13 5 6Z" fill="${INK}"/>`,
  oops:
    `<ellipse cx="-10" cy="3" rx="3.4" ry="4" fill="${INK}"/><ellipse cx="10" cy="3" rx="3.4" ry="4" fill="${INK}"/>` +
    `<path d="M-15 -5L-6 -8M15 -5L6 -8" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M-4 12Q0 8 4 12" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
}

// Лицо на время действия: веселое, зевающее или зажмуренное с ладонями у глаз
const YAWN =
  `<g class="hap"><path d="M-14 1Q-10 5 -6 1M6 1Q10 5 14 1" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
  `<ellipse cx="0" cy="10" rx="4" ry="5" fill="${INK}"/></g>`
const OUCH =
  `<g class="hap"><rect x="-19" y="-9" width="15" height="11" rx="5.5" fill="#f0a070" stroke="#b8603a" stroke-width=".8"/>` +
  `<rect x="4" y="-9" width="15" height="11" rx="5.5" fill="#f0a070" stroke="#b8603a" stroke-width=".8"/>` +
  `<path d="M-5 11Q-2.5 7 0 10Q2.5 13 5 9" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>`
const HAPPY_ACTS = new Set<BuddyAct>(['wave', 'jump', 'gift', 'cheer'])
// Действия от нажатия на талисмана: на втором уровне тепла при них всплывает сердечко
const PRESS_ACTS = new Set<BuddyAct>(['wave', 'jump', 'sneeze', 'hatoff'])
const HEART = `<g transform="translate(30 -52)"><path class="ht" d="M0 6C-9 -1 -6 -10 0 -5C6 -10 9 -1 0 6Z" fill="#ff5d7a"/></g>`
const SLEEP_FACE =
  `<path d="M-14 0Q-10 4 -6 0M6 0Q10 4 14 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
  `<ellipse cx="-17" cy="7" rx="4.5" ry="2.8" fill="#f08a80" opacity=".6"/><ellipse cx="17" cy="7" rx="4.5" ry="2.8" fill="#f08a80" opacity=".6"/>` +
  `<path d="M-3 8Q0 10 3 8" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
const ZZ =
  `<g transform="translate(26 -36)"><path class="zz" d="M0 0h7l-7 8h7" stroke="#8fb0d6" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>` +
  `<g transform="translate(37 -50)"><path class="zz z2" d="M0 0h5l-5 6h5" stroke="#8fb0d6" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`
const THERMOS =
  `<g transform="translate(-48 22)"><rect x="-5" y="-4" width="10" height="17" rx="2.5" fill="#c9d3dd" stroke="${RIM}" stroke-width=".8"/>` +
  `<rect x="-5" y="3" width="10" height="4" fill="#e23a4a"/><rect x="-4" y="-8" width="8" height="4.5" rx="1.5" fill="#8f9aa6"/>` +
  `<g class="stm"><path d="M-2 -10Q-5 -14 -2 -18Q1 -22 -2 -26" stroke="#e9f6ff" stroke-width="1.4" fill="none" stroke-linecap="round"/></g></g>`
// Лицо с опущенными глазами для подглядывания
const lowerEyes = (f: string) => f.replace(/cy="-1"/g, 'cy="4"').replace(/cy="1"/g, 'cy="5"').replace(/cy="-2.8"/g, 'cy="2.2"')

const SPARKLES =
  `<g class="spk" fill="#ffe9a8"><path d="M-58 -40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path d="M56 -52l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M60 -4l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>`

// Детали действий: рисуются только в своем действии (и в SVG, и в CSS)
function actParts(act: BuddyAct): { under: string; over: string } {
  if (act === 'sneeze') {
    const dots = [155, 168, 182, 195, 208, 188]
      .map((a, i) => `<g transform="translate(-34 ${-2 + (i % 3) * 2}) rotate(${a})"><circle class="pf" r="${1.4 + (i % 2) * 0.6}" fill="#cfe3f5" stroke="${RIM}" stroke-width=".4" style="animation-delay:${0.66 + i * 0.03}s"/></g>`)
      .join('')
    return { under: '', over: dots }
  }
  if (act === 'throw') {
    return {
      under: '',
      over: `<g transform="translate(-28 -46)"><g class="tb"><circle r="5.5" fill="#ffffff" stroke="${RIM}" stroke-width=".8"/><circle cx="1.6" cy="1.8" r="3" fill="#cfe3f5" opacity=".6"/></g></g>`,
    }
  }
  if (act === 'cheer') {
    const colors = ['#f2c230', '#e23a4a', '#36d07a', '#4a86f0', '#ffe2a8']
    const dots = [215, 232, 249, 266, 283, 300, 317, 335]
      .map((a, i) => `<g transform="translate(0 -38) rotate(${a})"><circle class="cf" r="${i % 2 === 0 ? 2.2 : 1.7}" fill="${colors[i % 5] ?? '#f2c230'}" style="animation-delay:${0.25 + (i % 3) * 0.05}s"/></g>`)
      .join('')
    return { under: '', over: dots }
  }
  if (act === 'gift') {
    const sp = [-6, 0, 6]
      .map((dx, i) => `<path class="gs" transform="translate(${dx} -24)" d="M0 -4l1.2 2.8 2.8 1.2-2.8 1.2L0 3.2l-1.2-2.8-2.8-1.2 2.8-1.2z" fill="#ffe9a8" style="animation-delay:${0.9 + i * 0.12}s"/>`)
      .join('')
    return {
      under: '',
      over:
        `<g transform="translate(52 38)"><g class="gf">` +
        `<rect x="-11" y="-16" width="22" height="16" rx="1.5" fill="#e23a4a" stroke="${RIM}" stroke-width=".6" stroke-opacity=".6"/>` +
        `<rect x="-2" y="-16" width="4" height="16" fill="#f2c230"/>` +
        `<g class="gl"><rect x="-13" y="-23" width="26" height="7" rx="1.5" fill="#f2455a" stroke="${RIM}" stroke-width=".6" stroke-opacity=".6"/><rect x="-2" y="-23" width="4" height="7" fill="#f2c230"/>` +
        `<path d="M0 -23Q-8 -32 -9 -25ZM0 -23Q8 -32 9 -25Z" fill="#f2c230"/></g>${sp}</g></g>`,
    }
  }
  return { under: '', over: '' }
}

// ---------- гирлянда: провисающий провод над шапкой, лампочки висят под ним ----------
function garlandSvg(lit: number, mode: GarlandMode): string {
  const palette = GARLAND_COLORS[mode]
  const xs = [21, 48, 75, 102, 129]
  const bulbs = xs
    .map((x, i) => {
      const t = (x - 8) / 134
      const y = Math.round((14 + 40 * t * (1 - t)) * 10) / 10
      const on = i < lit
      const c = on ? (palette[i % palette.length] ?? '#f2c230') : BULB_OFF
      const run = on && mode === 'run' ? ` class="rb" style="animation-delay:${i * 0.5 - 2.5}s"` : ''
      const body =
        (on ? `<circle cx="${x}" cy="${y + 7}" r="8" fill="${c}" opacity=".22"/>` : '') +
        `<circle cx="${x}" cy="${y + 7}" r="5" fill="${c}" stroke="${RIM}" stroke-width=".6" stroke-opacity=".6"/>` +
        (on ? `<circle cx="${x - 1.6}" cy="${y + 5.4}" r="1.3" fill="#fff" opacity=".7"/>` : '')
      return `<rect x="${x - 2}" y="${y - 1}" width="4" height="4" rx="1" fill="#3a4a40"/>` + (run === '' ? body : `<g${run}>${body}</g>`)
    })
    .join('')
  return `<path d="M8 14Q75 34 142 14" stroke="#6b7f73" stroke-width="1.5" fill="none" stroke-linecap="round"/>${bulbs}`
}

// ---------- сборка ----------
type State = { warmth: 0 | 1 | 2; sleep: boolean; thermos: boolean; peek: boolean }

function mascot(mood: BuddyMood, o: Outfit, act: BuddyAct, st: State): string {
  const mitten = o.extra === 'mittens' ? o.scarf : null
  const parts = actParts(act)
  const calm = mood === 'idle' || mood === 'working'
  let faceBody: string = FACE[mood]
  if (st.sleep && mood !== 'oops') faceBody = SLEEP_FACE
  else if (st.warmth === 2 && calm) faceBody = FACE.done
  else if (st.peek && calm) faceBody = lowerEyes(FACE[mood])
  const warmCheeks =
    st.warmth >= 1 && !st.sleep
      ? `<ellipse cx="-17" cy="7" rx="6" ry="3.9" fill="#ff7f8a" opacity=".5"/><ellipse cx="17" cy="7" rx="6" ry="3.9" fill="#ff7f8a" opacity=".5"/>`
      : ''
  const overlay =
    act === 'wake' ? YAWN : act === 'ouch' ? OUCH : HAPPY_ACTS.has(act) && mood !== 'done' && mood !== 'oops' ? HAPPY : ''
  const face = `<g class="face">${faceBody}${warmCheeks}</g>` + overlay
  const glassesSvg = glasses(o)

  const glowing = st.warmth === 2 && !st.sleep && mood === 'idle'
  const halo =
    glowing
      ? `<circle class="breathe" r="72" fill="url(#warm)"/>`
      : `<circle r="${mood === 'working' ? 70 : mood === 'done' ? 70 : st.sleep ? 50 : 62}" ${mood === 'idle' ? 'fill="url(#soft)"' : 'fill="url(#warm)"'}${mood === 'working' ? ' class="breathe"' : ''}/>`
  const idleRays = st.warmth >= 1 ? '#ffb383' : '#f0a070'
  const core =
    halo +
    (mood === 'oops'
      ? ''
      : mood === 'working'
        ? `<g transform="rotate(22)"><g class="sway">${rays(st.warmth >= 1 ? '#ffe08f' : '#ffd27a', 30, 24, mitten)}</g></g>`
        : mood === 'done'
          ? rays('#ffd27a', 30, 24, mitten)
          : st.sleep
            ? `<g opacity=".55">${rays(idleRays, 30, 20, mitten)}</g>`
            : rays(idleRays, 30, 20, mitten)) +
    (mood === 'oops' ? `<g opacity=".6">${FEET}</g>` : FEET) +
    `<circle r="30" fill="url(${mood === 'oops' ? '#bodyDim' : '#body'})"/>` +
    face +
    glassesSvg +
    scarfSvg(o) +
    hatSvg(o) +
    (st.thermos ? THERMOS : '') +
    (st.sleep ? ZZ : '') +
    (st.warmth === 2 && PRESS_ACTS.has(act) ? HEART : '')

  let inner = core
  if (st.sleep) inner = `<g class="slp">${core}</g>`
  else if (mood === 'idle') inner = `<g class="bob">${core}</g>`
  if (mood === 'done') inner = `<g class="hop">${core}</g>`
  if (st.peek && calm && !st.sleep) inner = `<g transform="rotate(5 0 38)">${inner}</g>`
  const sparkles = mood === 'done' ? SPARKLES : ''
  const oopsWrap = mood === 'oops' ? (x: string) => `<g opacity=".9">${x}</g>` : (x: string) => x

  return `<g class="a-${act}">${oopsWrap(`<g class="bd">${parts.under}${inner}${parts.over}</g>`)}${sparkles}</g>`
}

const cache = new Map<string, string>()

export function buddySvg(look: BuddyLook): string {
  const { mood, act, garland } = look
  const lit = mood === 'done' ? 5 : mood === 'oops' ? 0 : Math.max(0, Math.min(Math.floor(look.tools), 5))
  const o = paint(look.outfit, mood === 'oops')
  const nonce = act === 'none' ? 0 : look.nonce
  const flip = act === 'throw' && look.flip === true
  const st: State = {
    warmth: look.warmth ?? 0,
    sleep: look.sleep === true,
    thermos: look.thermos === true,
    peek: look.peek === true,
  }
  const key = [mood, lit, garland, act, nonce, flip, st.warmth, st.sleep, st.thermos, st.peek, o.hat, o.hatBand, o.hatStripe, o.scarf, o.scarfShade, o.extra].join('|')
  const hit = cache.get(key)
  if (hit !== undefined) return hit

  const css =
    CSS_BASE +
    CSS_MOOD[mood] +
    CSS_ACT[act] +
    (st.warmth === 2 && mood === 'idle' ? CSS_BREATHE : '') +
    (st.warmth === 2 && PRESS_ACTS.has(act) ? CSS_HEART : '') +
    (st.sleep ? CSS_SLEEP : '') +
    (st.thermos ? CSS_STEAM : '') +
    (garland === 'run' && lit > 0 && !st.sleep ? CSS_RUN : '') +
    CSS_END
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BUDDY_SVG_WIDTH} ${BUDDY_SVG_HEIGHT}"${act === 'none' ? '' : ` data-n="${nonce}"`}>` +
    DEFS +
    `<style>${css}</style>` +
    (st.sleep ? `<g opacity=".35">${garlandSvg(lit, garland)}</g>` : garlandSvg(lit, garland)) +
    (flip ? `<g transform="translate(${BUDDY_SVG_WIDTH} 0) scale(-1 1)">` : '') +
    `<g transform="translate(${CX} ${CY})">${mascot(mood, o, act, st)}</g>` +
    (flip ? `</g>` : '') +
    `</svg>`

  if (cache.size > 200) cache.clear()
  cache.set(key, svg)
  return svg
}

// ---------- значки для кнопок ----------
export function giftBoxSvg(state: 'closed' | 'none'): string {
  if (state === 'none') {
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">` +
      `<g fill="none" stroke="#5d6f85" stroke-width="1.4" stroke-linejoin="round" opacity=".75">` +
      `<rect x="4" y="11" width="16" height="10" rx="1.5" stroke-dasharray="2.2 1.8"/>` +
      `<rect x="3" y="8" width="18" height="4" rx="1" stroke-dasharray="2.2 1.8"/></g></svg>`
    )
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">` +
    `<defs><radialGradient id="gg"><stop offset="0" stop-color="#ffcf70" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient></defs>` +
    `<circle cx="12" cy="13" r="11.5" fill="url(#gg)"/>` +
    `<rect x="4" y="11" width="16" height="10" rx="1.5" fill="#e23a4a" stroke="${RIM}" stroke-width=".6" stroke-opacity=".7"/>` +
    `<rect x="3" y="8" width="18" height="4" rx="1" fill="#f2455a" stroke="${RIM}" stroke-width=".6" stroke-opacity=".7"/>` +
    `<rect x="11" y="8" width="2" height="13" fill="#f2c230"/>` +
    `<path d="M12 8Q7 2.5 6.2 6.2Q7 8 12 8ZM12 8Q17 2.5 17.8 6.2Q17 8 12 8Z" fill="#f2c230"/></svg>`
  )
}

// Значок пульта: снежинка с шестью лучами, того же размера, что снежок и подарок
export function snowflakeSvg(): string {
  const arm =
    `<path d="M12 12V2.6M12 5.4L9.6 3.4M12 5.4L14.4 3.4M12 8.4L9.2 6.2M12 8.4L14.8 6.2"/>`
  let arms = ''
  for (let i = 0; i < 6; i++) arms += `<g transform="rotate(${i * 60} 12 12)">${arm}</g>`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">` +
    `<g fill="none" stroke="${RIM}" stroke-width="3" stroke-linecap="round" opacity=".55">${arms}</g>` +
    `<g fill="none" stroke="#dff3ff" stroke-width="1.7" stroke-linecap="round">${arms}</g>` +
    `<circle cx="12" cy="12" r="1.7" fill="#dff3ff"/>` +
    `</svg>`
  )
}

export function snowballSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">` +
    `<defs><radialGradient id="sb" cx=".38" cy=".34" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e6f1fb"/><stop offset="1" stop-color="#b9d2e8"/></radialGradient></defs>` +
    `<circle cx="12" cy="12" r="9.5" fill="url(#sb)" stroke="${RIM}" stroke-width=".9"/>` +
    `<circle cx="8.6" cy="8.4" r="2" fill="#ffffff" opacity=".8"/>` +
    `</svg>`
  )
}

// ---------- снеговик на плашке: до трех шаров, на каждое нажатие кнопки снежка ----------
// Того же масштаба, что и талисман: viewBox 110x140, нижний шар лежит на нижнем крае,
// как ноги талисмана на кромке поля ввода. Варианты готового снеговика:
// 0 наушники, 1 вязаная шапка цвета наряда, 2 звезда над головой.
export const SNOWMAN_WIDTH = 110
export const SNOWMAN_HEIGHT = 140

// Новый шар появляется с задержкой 1,5 с: к этому времени Клодик уже бросил снежок
// (бросок длится 1,8 с, снежок уходит из руки на 0,94 с). До начала шар скрыт (both).
const SNOW_CSS =
  `.pop{transform-box:fill-box;transform-origin:center bottom;animation:pop .8s cubic-bezier(.2,1.3,.4,1) 1.5s 1 both}` +
  `@keyframes pop{0%{transform:translateY(-16px) scale(.2) rotate(-40deg);opacity:0}55%{opacity:1}100%{transform:translateY(0) scale(1) rotate(0);opacity:1}}` +
  // таяние при сбросе: задержка чуть больше, чем у фона, потому что фон перерисовывается дольше
  `.melt{animation:melt 1.1s ease-in .55s 1 both}@keyframes melt{0%{opacity:1}100%{opacity:0}}` +
  `@media (prefers-reduced-motion: reduce){*{animation:none!important}.melt{opacity:0}}`

const SNOW_DEFS =
  `<defs><radialGradient id="sn" cx=".36" cy=".32" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e8f2fb"/><stop offset="1" stop-color="#b4cde4"/></radialGradient></defs>`

const SNOW_BALL = `fill="url(#sn)" stroke="${RIM}" stroke-width="1.2" stroke-opacity=".85"`
const snowCache = new Map<string, string>()

export function snowmanSvg(stage: 1 | 2 | 3, variant: 0 | 1 | 2, hat: string, fresh: boolean, nonce: number, melt = false): string {
  const key = `${stage}|${variant}|${hat}|${fresh}|${fresh ? nonce : 0}|${melt}`
  const hit = snowCache.get(key)
  if (hit !== undefined) return hit

  // новый шар играет появление; на стадии 3 это голова со всем, что на ней
  const pop = (s: number, body: string) => (fresh && stage === s ? `<g class="pop">${body}</g>` : body)
  const base = `<ellipse cx="55" cy="139" rx="34" ry="3" fill="#0a1c2b" opacity=".18"/><circle cx="55" cy="116" r="24" ${SNOW_BALL}/>`
  const middle =
    `<circle cx="55" cy="80" r="18" ${SNOW_BALL}/>` +
    `<circle cx="55" cy="74" r="2.4" fill="#2a2f38"/><circle cx="55" cy="84" r="2.4" fill="#2a2f38"/>`
  const arms = `<path d="M38 78L14 64M72 78L96 64" stroke="#6b4a2b" stroke-width="2.8" stroke-linecap="round" fill="none"/>`
  const extra =
    variant === 0
      ? `<path d="M42 50Q55 24 68 50" stroke="#5d6f85" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
        `<circle cx="42" cy="52" r="6.5" fill="#e23a4a" stroke="${RIM}" stroke-width=".8"/><circle cx="68" cy="52" r="6.5" fill="#e23a4a" stroke="${RIM}" stroke-width=".8"/>`
      : variant === 1
        ? `<path d="M42 47Q42 29 55 29Q68 29 68 47Z" fill="${hat}" stroke="${RIM}" stroke-width=".8"/>` +
          `<rect x="41" y="43" width="28" height="7" rx="3.5" fill="#f1f6fb" stroke="${RIM}" stroke-width=".8"/>` +
          `<circle cx="55" cy="27" r="5.5" fill="#f1f6fb" stroke="${RIM}" stroke-width=".8"/>`
        : `<path d="M55 39L55 33" stroke="#6b4a2b" stroke-width="2"/>` +
          `<path d="M55 15L58 23L66 23L60 28L62 36L55 31L48 36L50 28L44 23L52 23Z" fill="#f2c230" stroke="#b8860b" stroke-width=".8"/>`
  const head =
    `<circle cx="55" cy="52" r="13" ${SNOW_BALL}/>` +
    `<circle cx="50.5" cy="49" r="1.9" fill="#2a2f38"/><circle cx="59.5" cy="49" r="1.9" fill="#2a2f38"/>` +
    `<path d="M55 52L69 55L55 57.5Z" fill="#ff8c2a"/>` +
    `<path d="M49 58Q55 63 61 58" stroke="#2a2f38" stroke-width="1.4" fill="none"/>` +
    extra

  const out =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SNOWMAN_WIDTH} ${SNOWMAN_HEIGHT}"${fresh ? ` data-n="${nonce}"` : ''}>` +
    SNOW_DEFS +
    `<style>${SNOW_CSS}</style>` +
    (melt ? `<g class="melt">` : '') +
    pop(1, base) +
    (stage >= 2 ? pop(2, middle) : '') +
    (stage >= 3 ? pop(3, arms + head) : '') +
    (melt ? `</g>` : '') +
    `</svg>`
  if (snowCache.size > 200) snowCache.clear()
  snowCache.set(key, out)
  return out
}
