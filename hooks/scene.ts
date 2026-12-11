// Живой фон «Зимний прииск»: ночное небо с сиянием, ельник, замерзшая река,
// избушка старателя с теплым окном, гирлянда, снег. Главная героиня - аврора:
// медленные «дышащие» занавесы. Когда задача выполнена, по сиянию проходит
// мягкая волна света, в полночь добавляется салют, а там, где кликнули,
// вспыхивает маленький блик. Этот SVG же служит запасным вариантом, если
// GPU-шейдер выключен, поэтому он должен выглядеть законченным сам по себе.

export type SceneMood = 'idle' | 'working' | 'done' | 'midnight' | 'snowball'
export type Spark = { x: number; y: number; n: number } | null
// Снеговики на снегу: balls от 0 до 9 (по три шара на снеговика, до трех снеговиков),
// fresh включает появление самого нового шара, scarf цвет шарфа второго снеговика
// melt: снеговики тают (сброс): рисуются как были и плавно исчезают
// tree: новогодняя елка в правом поле, count игрушек (рисуется не больше 24), fresh показывает
// появление самой новой
export type Snow = {
  balls: number
  fresh: boolean
  scarf?: string
  melt?: boolean
  tree?: { count: number; fresh: boolean }
}
const NO_SNOW: Snow = { balls: 0, fresh: false }

const VW = 1600
const VH = 1000

// Детерминированный генератор: один и тот же фон при каждой перерисовке
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const r1 = (n: number) => Math.round(n * 10) / 10

// Периоды дыхания занавесов, секунды: простые числа, общее кратное огромно,
// поэтому узор не повторяется на глаз. Отражение на льду дышит с первым слоем
const CSS = `
.k1{stop-color:#040b18}.k2{stop-color:#0c1f3c}.k3{stop-color:#1b3658}
.hill{fill:#0f2440}.far{fill:#123149}.near{fill:#0a1c2b}.cap{fill:#dce8f4;opacity:.85}
.ground{fill:url(#ground)}.g1{stop-color:#5d7a9b}.g2{stop-color:#2a4366}.river{fill:#9cbcdb;opacity:.35}.ice{stroke:#e8f2fb;stroke-width:2;opacity:.35;fill:none}
.log{fill:#3b2416}.logl{stroke:#2a180d;stroke-width:3}.roof{fill:#e9f1f9}.door{fill:#24150c}
.st{fill:#ffffff}.wire{stroke:#3a4a40;stroke-width:2;fill:none}.smoke{fill:#c9d6e3}.moon{opacity:1}
.stars{opacity:1}.sun{display:none}
.xt{fill:#13453b}.xk{fill:#3b2a1a}.o0{fill:#f2c230;stroke:#f2c230}.o1{fill:#e23a4a;stroke:#e23a4a}.o2{fill:#36d07a;stroke:#36d07a}.o3{fill:#4a86f0;stroke:#4a86f0}.o4{fill:#ffe2a8;stroke:#ffe2a8}
.o0,.o1,.o2,.o3,.o4{stroke-opacity:.35;stroke-width:5}.tsr{fill:#f2c230;stroke:#fff3b0;stroke-width:1.5}.tg{stroke:#e8d9a0;stroke-width:1.6;fill:none;opacity:.85}
.tk{animation:tk 4s ease-in-out infinite}.t1{animation-delay:-.7s}.t2{animation-delay:-1.4s}.t3{animation-delay:-2.1s}.t4{animation-delay:-2.8s}.t5{animation-delay:-3.4s}
@keyframes tk{0%,100%{opacity:1}50%{opacity:.35}}
.ofr{transform-box:fill-box;transform-origin:center;animation:ofr 1.4s ease-out 1 both}
@keyframes ofr{from{opacity:0;transform:scale(.3)}}
@media (prefers-reduced-motion: reduce){.tk,.ofr{animation:none}}
.smb{fill:url(#sn);stroke-width:1.2}.co{stroke:#2a2f38;stroke-width:4.4;stroke-linecap:round}.tw2{stroke:#6b4a2b;stroke-width:2.6;stroke-linecap:round;fill:none}.mo{stroke:#2a2f38;stroke-width:1.4;fill:none}
.n1{stop-color:#f6fbff}.n2{stop-color:#d9e7f6}.n3{stop-color:#9db4d2}.sbo{stroke:#7f98b8;stroke-opacity:.5}.ssh{fill:#0a1c2b;opacity:.28}
.aura{opacity:.55}
.aur-w{opacity:.85;animation:up 2.5s ease-out both}
.aur-m{opacity:.9;animation:up 2.5s ease-out both}
@keyframes up{from{opacity:.55}}
@media (prefers-color-scheme: light){
.k1{stop-color:#8fbbe8}.k2{stop-color:#e3e6f2}.k3{stop-color:#f8d2c2}
.hill{fill:#b3cbe2}.far{fill:#6d91ab}.near{fill:#3d647e}.g1{stop-color:#f3f8fc}.g2{stop-color:#e1ebf5}.river{fill:#a9c8e4;opacity:.6}
.stars,.moon,.aura,.shoot{display:none}.sun{display:block}
.smoke{fill:#8399ae}.wire{stroke:#41513f}
.xt{fill:#3f7d78}.n1{stop-color:#ffffff}.n2{stop-color:#eef4fa}.n3{stop-color:#a6bfd9}.sbo{stroke:#5f84a8;stroke-opacity:.95}.ssh{fill:#3d647e;opacity:.3}
.sbd.sbl{fill:#e0954f}.sbs.sbt{fill:url(#sbtd)}
}
.tw{animation:tw 5s ease-in-out infinite}
@keyframes tw{0%,100%{opacity:.95}50%{opacity:.2}}
.cu{transform-box:fill-box;transform-origin:50% 100%}
.b1{animation:b1 41s ease-in-out infinite}
.b2{animation:b2 59s ease-in-out infinite}
.b3{animation:b3 73s ease-in-out infinite}
.b4{animation:b4 89s ease-in-out infinite}
@keyframes b1{0%,100%{transform:translateX(0) scaleY(.88);opacity:.78}50%{transform:translateX(16px) scaleY(1.14);opacity:1}}
@keyframes b2{0%,100%{transform:translateX(10px) scaleY(1.1);opacity:.6}50%{transform:translateX(-14px) scaleY(.86);opacity:.9}}
@keyframes b3{0%,100%{transform:translateX(-8px) scaleY(.92);opacity:.55}50%{transform:translateX(12px) scaleY(1.2);opacity:.88}}
@keyframes b4{0%,100%{transform:translateX(6px) scaleY(1.12);opacity:.48}50%{transform:translateX(-10px) scaleY(.9);opacity:.78}}
.rf{animation:rf 41s ease-in-out infinite}
@keyframes rf{0%,100%{opacity:.5}50%{opacity:1}}
.wave{opacity:0;animation:wave 4s ease-in-out 1 forwards}
@keyframes wave{0%{transform:translateX(-450px);opacity:0}18%{opacity:1}82%{opacity:1}100%{transform:translateX(2050px);opacity:0}}
.shoot{opacity:0;animation:shoot 85s linear -68s infinite}
@keyframes shoot{0%,98.4%{transform:translateX(0);opacity:0}98.8%{opacity:1}100%{transform:translateX(300px);opacity:0}}
.win{animation:flick 3.4s ease-in-out infinite}
@keyframes flick{0%,100%{opacity:1}45%{opacity:.78}60%{opacity:.92}}
.smoke{transform-box:fill-box;transform-origin:center;opacity:0;animation:rise 7s ease-out infinite}
@keyframes rise{0%{transform:translate(0,0) scale(.5);opacity:.45}100%{transform:translate(-30px,-120px) scale(1.8);opacity:0}}
.bl{animation:blink 5s ease-in-out infinite}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.5}}
.boom{opacity:0;transform-origin:0 0;animation:boom 1.9s ease-out infinite}
@keyframes boom{0%{transform:scale(.08);opacity:1}70%{transform:scale(1);opacity:1}100%{transform:scale(1.15);opacity:0}}
.sp{opacity:0;transform-origin:0 0;animation:spark 1.6s ease-out 1 forwards}
@keyframes spark{0%{transform:scale(.3) rotate(-20deg);opacity:0}25%{opacity:.95}100%{transform:scale(1.1) rotate(15deg);opacity:0}}
.sbx{animation:sbx 1.2s linear 1 both}
.sby{animation:sby 1.2s cubic-bezier(.25,.75,.45,1) 1 both}
@keyframes sbx{from{transform:translateX(0)}to{transform:translateX(-480px)}}
@keyframes sby{0%{transform:translateY(0);opacity:1}92%{opacity:1}100%{transform:translateY(-650px);opacity:0}}
.sbd{opacity:0;animation:sbd .9s ease-out 1.2s 1 both}
@keyframes sbd{0%{transform:translateX(0) scale(.5);opacity:0}15%{opacity:1}100%{transform:translateX(84px) scale(1);opacity:0}}
.sbk{opacity:0;animation:sbk .8s ease-out 1.2s 1 both}
@keyframes sbk{0%{transform:scale(.2);opacity:0}30%{opacity:.9}100%{transform:scale(1.3);opacity:0}}
.sbs{opacity:0;animation:sbs 1.1s ease-in 1.45s 1 both}
@keyframes sbs{0%{transform:translateX(0);opacity:0}15%{opacity:1}100%{transform:translateX(420px);opacity:0}}
.spop{transform-box:fill-box;transform-origin:center bottom;animation:spop .9s cubic-bezier(.2,1.3,.4,1) 1.5s 1 both}
@keyframes spop{0%{transform:translateY(-30px) scale(.2) rotate(-40deg);opacity:0}55%{opacity:1}100%{transform:translateY(0) scale(1) rotate(0);opacity:1}}
.smelt{animation:smelt 1.1s ease-in .2s 1 both}
@keyframes smelt{0%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion: reduce){.spop{animation:none}.smelt{animation:none;opacity:0}}
.sbb{fill:#ffffff;stroke:#9db8d6;stroke-width:1.5}.sbl{fill:#ffffff}.sbt{fill:url(#sbt)}
`


// Ель из трех ярусов и снежные шапки на каждом
function tree(x: number, base: number, h: number): { body: string; caps: string } {
  const w = h * 0.42
  let body = `M${r1(x - 3)} ${r1(base)}h6v${r1(-h * 0.12)}h-6Z`
  let caps = ''
  for (let i = 0; i < 3; i++) {
    const top = base - h + i * h * 0.26
    const bottom = base - h * 0.1 - (2 - i) * h * 0.22
    const half = w * (0.55 + i * 0.22)
    body += `M${r1(x)} ${r1(top)}L${r1(x + half)} ${r1(bottom)}L${r1(x - half)} ${r1(bottom)}Z`
    const ch = (bottom - top) * 0.22
    caps += `M${r1(x)} ${r1(top)}L${r1(x + half * 0.3)} ${r1(top + ch)}L${r1(x)} ${r1(top + ch * 0.75)}L${r1(x - half * 0.3)} ${r1(top + ch)}Z`
  }
  return { body, caps }
}

function forest(seed: number, ranges: readonly (readonly [number, number])[], base: number, hMin: number, hMax: number, step: number) {
  const rand = rng(seed)
  let body = ''
  let caps = ''
  for (const [from, to] of ranges) {
    for (let x = from; x <= to; x += step * (0.7 + rand() * 0.6)) {
      const t = tree(x, base + rand() * 14, hMin + rand() * (hMax - hMin))
      body += t.body
      caps += t.caps
    }
  }
  return { body, caps }
}

function stars(): string {
  const rand = rng(11)
  let out = ''
  for (let i = 0; i < 70; i++) {
    const x = r1(rand() * VW)
    const y = r1(rand() * 520)
    const r = r1(0.8 + rand() * 1.6)
    const d = r1(rand() * 5)
    out += `<circle class="st tw" cx="${x}" cy="${y}" r="${r}" style="animation-delay:-${d}s"/>`
  }
  return out
}

// Занавес сияния: волнистый нижний край, неровный верх. Заливка - вертикальный
// градиент (зеленый низ, бирюза, фиолетовая дымка вверху), размывается группой
function curtain(seed: number, base: number, h: number, amp: number, cls: string): string {
  const rand = rng(seed)
  const bot: string[] = []
  const top: string[] = []
  for (let x = -100; x <= 1700; x += 90) {
    const yb = base + Math.sin(x / 230 + seed) * amp + Math.sin(x / 90 + seed * 2) * amp * 0.35
    const fold = 0.62 + 0.28 * Math.sin(x / 170 + seed * 3) * Math.sin(x / 310 + seed) + rand() * 0.14
    bot.push(`${x} ${r1(yb)}`)
    top.push(`${x} ${r1(base - h * fold)}`)
  }
  // складки: широкие мягкие полосы разной высоты делают занавес рифленым
  let folds = ''
  for (let x = -80; x < 1680; x += 38 + rand() * 40) {
    const yb = base + Math.sin(x / 230 + seed) * amp + Math.sin(x / 90 + seed * 2) * amp * 0.35 + 8
    const fh = h * (0.3 + rand() * 0.7)
    const fw = r1(22 + rand() * 30)
    folds += `<rect x="${r1(x)}" y="${r1(yb - fh)}" width="${fw}" height="${r1(fh)}" fill="url(#aur)" opacity="${r1(0.35 + rand() * 0.4)}"/>`
  }
  return `<g class="cu ${cls}"><path fill="url(#aur)" d="M${bot.join('L')}L${top.reverse().join('L')}Z"/>${folds}</g>`
}

function burst(cx: number, cy: number, color: string, delay: number, rays: number, len: number, cls: string): string {
  let lines = ''
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2
    lines += `M${r1(Math.cos(a) * len * 0.25)} ${r1(Math.sin(a) * len * 0.25)}L${r1(Math.cos(a) * len)} ${r1(Math.sin(a) * len)}`
  }
  return `<g transform="translate(${r1(cx)} ${r1(cy)})"><g class="${cls}" style="animation-delay:${delay}s"><path d="${lines}" stroke="${color}" stroke-width="4" stroke-linecap="round" fill="none"/><circle r="6" fill="${color}"/></g></g>`
}

// Мягкий блик-звездочка в цветах сияния: четыре тонких луча и светлое ядро
function glint(cx: number, cy: number, color: string): string {
  return (
    `<g transform="translate(${r1(cx)} ${r1(cy)})"><g class="sp">` +
    `<path d="M0 -26Q2.5 -2.5 26 0Q2.5 2.5 0 26Q-2.5 2.5 -26 0Q-2.5 -2.5 0 -26Z" fill="${color}" opacity=".85"/>` +
    `<path d="M0 -12Q1.5 -1.5 12 0Q1.5 1.5 0 12Q-1.5 1.5 -12 0Q-1.5 -1.5 0 -12Z" transform="rotate(45)" fill="#ffffff" opacity=".8"/>` +
    `<circle r="3.5" fill="#ffffff"/></g></g>`
  )
}

function eaveLights(x: number, y: number): string {
  // гирлянда по краю крыши избушки
  const colors = ['#e23a4a', '#f2c230', '#36b36a', '#4a86f0']
  const rand = rng(5)
  let out = `<path class="wire" d="M${x - 18} ${y - 82}Q${x + 85} ${y - 66} ${x + 188} ${y - 82}"/>`
  for (let i = 1; i < 12; i++) {
    const t = i / 12
    const bx = (1 - t) * (1 - t) * (x - 18) + 2 * (1 - t) * t * (x + 85) + t * t * (x + 188)
    const by = (1 - t) * (1 - t) * (y - 82) + 2 * (1 - t) * t * (y - 66) + t * t * (y - 82)
    const c = colors[i % colors.length] ?? '#f2c230'
    out += `<ellipse class="bl" cx="${r1(bx)}" cy="${r1(by + 5)}" rx="3.5" ry="5" fill="${c}" style="animation-delay:-${r1(rand() * 5)}s"/>`
  }
  return out
}

function hut(): string {
  // избушка слева внизу
  const x = 150
  const y = 862
  let logs = ''
  for (let i = 0; i < 5; i++) {
    logs += `<line class="logl" x1="${x}" y1="${y - 14 - i * 16}" x2="${x + 170}" y2="${y - 14 - i * 16}"/>`
  }
  return (
    `<ellipse cx="${x + 120}" cy="${y - 40}" rx="70" ry="60" fill="url(#glow)" class="win"/>` +
    `<rect class="log" x="${x}" y="${y - 88}" width="170" height="88" rx="4"/>` +
    logs +
    `<rect class="door" x="${x + 22}" y="${y - 62}" width="34" height="62" rx="3"/>` +
    `<rect class="win" x="${x + 100}" y="${y - 64}" width="44" height="34" rx="3" fill="#ffc861"/>` +
    `<path d="M${x + 122} ${y - 64}v34M${x + 100} ${y - 47}h44" stroke="#3b2416" stroke-width="3"/>` +
    `<rect class="log" x="${x + 120}" y="${y - 160}" width="22" height="50"/>` +
    `<path class="roof" d="M${x - 24} ${y - 84}L${x + 85} ${y - 150}L${x + 194} ${y - 84}Q${x + 85} ${y - 70} ${x - 24} ${y - 84}Z"/>` +
    `<path class="roof" d="M${x + 116} ${y - 162}h30q-15 -10 -30 0Z"/>` +
    eaveLights(x, y) +
    `<circle class="smoke" cx="${x + 131}" cy="${y - 175}" r="12"/>` +
    `<circle class="smoke" cx="${x + 131}" cy="${y - 175}" r="12" style="animation-delay:-2.3s"/>` +
    `<circle class="smoke" cx="${x + 131}" cy="${y - 175}" r="12" style="animation-delay:-4.6s"/>`
  )
}

// Тяжелые части фона считаются один раз
const FAR = forest(3, [[-10, 560], [1040, 1620]], 820, 90, 160, 34)
const NEAR = forest(9, [[-60, 50], [430, 540], [1130, 1620]], 905, 150, 260, 52)

// Небо: градиент, звезды, зимнее солнце (только в светлой теме), падающая звезда
const SKY =
  `<rect width="${VW}" height="${VH}" fill="url(#sky)"/>` +
  `<g class="stars">${stars()}</g>` +
  `<g class="sun"><ellipse cx="720" cy="780" rx="1000" ry="300" fill="url(#rose)"/><circle cx="720" cy="700" r="330" fill="url(#sunhalo)"/><circle cx="720" cy="700" r="46" fill="#fff4de"/></g>` +
  `<g transform="translate(1010 150) rotate(21)"><rect class="shoot" x="-150" y="0" width="150" height="2" rx="1" fill="url(#tail)"/></g>`

// Сияние: четыре занавеса разной высоты, самый дальний и высокий рисуется первым
const AURORA =
  `<g filter="url(#blur)">` +
  curtain(19, 350, 190, 25, 'b4') +
  curtain(7, 410, 260, 35, 'b2') +
  curtain(3, 470, 330, 40, 'b1') +
  curtain(13, 520, 230, 30, 'b3') +
  `</g>`

// Луна рисуется поверх сияния (иначе она зеленеет), но за холмами и лесом
const MOON =
  `<g class="moon"><circle cx="250" cy="380" r="30" fill="#f3efd8"/><circle cx="240" cy="372" r="6" fill="#e2dcc0"/><circle cx="262" cy="392" r="4" fill="#e2dcc0"/></g>`

// Холодный зеленоватый отсвет на льду реки и на снегу, дышит вместе с первым слоем
const REFLECT =
  `<ellipse class="rf" cx="800" cy="888" rx="780" ry="44" fill="url(#rg)"/>` +
  `<ellipse class="rf" cx="800" cy="965" rx="300" ry="48" fill="url(#rg)"/>`

const LAND =
  `<path class="hill" d="M0 760Q220 690 470 742T960 735T1600 722V1000H0Z"/>` +
  `<path class="far" d="${FAR.body}"/><path class="cap" d="${FAR.caps}"/>` +
  `<path class="ground" d="M0 870Q300 845 640 872T1250 860T1600 868V1000H0Z"/>` +
  `<path class="river" d="M480 1000Q640 930 800 925T1120 1000Z"/>` +
  `<path class="ice" d="M600 975Q700 945 800 944M840 962Q920 952 990 970"/>`

const FRONT = hut() + `<path class="near" d="${NEAR.body}"/><path class="cap" d="${NEAR.caps}"/>`

const DEFS =
  `<defs>` +
  `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="k1"/><stop offset=".55" class="k2"/><stop offset=".8" class="k3"/><stop offset="1" class="k3"/></linearGradient>` +
  `<linearGradient id="aur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7b6cf0" stop-opacity="0"/><stop offset=".3" stop-color="#7b6cf0" stop-opacity=".45"/><stop offset=".6" stop-color="#29c7d6" stop-opacity=".7"/><stop offset=".88" stop-color="#2be38a" stop-opacity="1"/><stop offset="1" stop-color="#2be38a" stop-opacity=".85"/></linearGradient>` +
  `<linearGradient id="tail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity=".95"/></linearGradient>` +
  `<radialGradient id="wv"><stop offset="0" stop-color="#d8fff0" stop-opacity=".9"/><stop offset=".5" stop-color="#7ff5c8" stop-opacity=".45"/><stop offset="1" stop-color="#7ff5c8" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="rg"><stop offset="0" stop-color="#3dffa0" stop-opacity=".75"/><stop offset=".6" stop-color="#29c7d6" stop-opacity=".3"/><stop offset="1" stop-color="#29c7d6" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="sunhalo"><stop offset=".12" stop-color="#fff0cf" stop-opacity=".9"/><stop offset=".4" stop-color="#ffc9a0" stop-opacity=".4"/><stop offset="1" stop-color="#ffb4a0" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="rose"><stop offset="0" stop-color="#ff9fa0" stop-opacity=".6"/><stop offset=".6" stop-color="#ffbfa8" stop-opacity=".25"/><stop offset="1" stop-color="#ffbfa8" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g1"/><stop offset="1" class="g2"/></linearGradient>` +
  `<radialGradient id="glow"><stop offset="0" stop-color="#ffcf70" stop-opacity=".85"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient>` +
  `<filter id="blur" filterUnits="userSpaceOnUse" x="-200" y="-100" width="2000" height="800"><feGaussianBlur stdDeviation="14"/></filter>` +
  `</defs>`

const FIREWORKS =
  burst(520, 420, '#f2c230', 0, 14, 80, 'boom') +
  burst(1300, 380, '#e23a4a', 0.6, 12, 70, 'boom') +
  burst(1040, 480, '#36d07a', 1.2, 14, 64, 'boom') +
  burst(760, 340, '#4a86f0', 0.9, 10, 56, 'boom')

// Волна света для настроения 'done': один проход слева направо, потом покой
const WAVE = `<ellipse class="wave" cx="0" cy="330" rx="400" ry="240" fill="url(#wv)"/>`

// Снежок: летит дугой из правого нижнего угла в небо (~1.2 с), там раскрывается
// мягкий веер из девяти искр и падает короткая звездочка; все гаснет к 2,8 с,
// и фон снова в обычном виде. Дуга: по x равномерно, по y с замедлением вверху.
// Днем искры и хвост золотистые, чтобы не терялись на светлом небе
const SB_X = 1380
const SB_Y = 880
const SB_ENDX = SB_X - 480
const SB_ENDY = SB_Y - 650
const SNOWBALL =
  `<defs>` +
  `<linearGradient id="sbt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity=".95"/></linearGradient>` +
  `<linearGradient id="sbtd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e0954f" stop-opacity="0"/><stop offset="1" stop-color="#e0954f" stop-opacity=".95"/></linearGradient>` +
  `</defs>` +
  `<g transform="translate(${SB_X} ${SB_Y})"><g class="sbx"><g class="sby"><circle class="sbb" r="16"/><circle cx="4.5" cy="5" r="9" fill="#cfe3f5" opacity=".55"/><circle cx="-5" cy="-5" r="4.5" fill="#ffffff"/></g></g></g>` +
  `<g transform="translate(${SB_ENDX} ${SB_ENDY})">` +
  [0, 1, 2, 3, 4, 5, 6, 7, 8]
    .map(i => `<g transform="rotate(${i * 40 + 10})"><circle class="sbd sbl" cx="${12 + (i % 3) * 6}" r="${4.5 + (i % 2) * 1.5}" style="animation-delay:${1.2 + (i % 3) * 0.04}s"/></g>`)
    .join('') +
  `<circle class="sbk" r="34" fill="#ffffff" opacity=".35"/>` +
  `<g transform="rotate(62)"><rect class="sbs sbt" x="-150" y="-1.5" width="150" height="3" rx="1.5"/></g></g>`

// Снеговики: каждый строится из трех шаров. Первый стоит на правом краю, второй на
// левом, третий рядом с первым. Основания на снегу перед стволами. Шарик на шаг: одно
// нажатие кнопки снежка. Исходные координаты 110x140, низ нижнего шара на y=140.
const SNOW_SPOTS: readonly (readonly [number, number])[] = [
  [1255, 952],
  [262, 958],
  [1352, 962],
]
const SM_BALL = 'class="smb sbo"'

function snowman(k: number, stage: number, fresh: boolean, scarf: string): string {
  const [x, y] = SNOW_SPOTS[k] ?? [1255, 952]
  const pop = (s: number, body: string) => (fresh && stage === s ? `<g class="spop">${body}</g>` : body)
  const base = `<circle cx="55" cy="116" r="24" ${SM_BALL}/>`
  const middle = `<circle cx="55" cy="80" r="18" ${SM_BALL}/><path class="co" d="M55 74h.1M55 84h.1"/>`
  const arms = `<path class="tw2" d="M38 78L16 64M72 78L94 64"/>`
  const scarfSvg =
    k === 1 ? `<path d="M41 62Q55 72 69 62L68 69Q55 79 42 69ZM62 70L72 69L74 86L65 84Z" fill="${scarf}"/>` : ''
  const hat =
    k === 0
      ? `<path d="M44 40L47 25H63L66 40ZM41 38h28v4H41Z" fill="#8a94a3" stroke="#5d6f85" stroke-width=".8"/>`
      : k === 2
        ? `<path d="M46 20h18v19H46ZM40 37h30v4.5H40Z" fill="#1d2230"/><path d="M46 31h18v4.5H46Z" fill="#c8323f"/>` +
          `<path d="M58 31Q63 25 68 29Q63 34 58 31Z" fill="#2f8f57"/><circle cx="60" cy="33" r="2" fill="#d7263d"/>`
        : ''
  const head =
    `<circle cx="55" cy="52" r="13" ${SM_BALL}/>` +
    `<path class="co" d="M50.5 49h.1M59.5 49h.1"/>` +
    `<path d="M55 52L69 55L55 57.5Z" fill="#ff8c2a"/>` +
    `<path class="mo" d="M49 58Q55 63 61 58"/>` +
    scarfSvg +
    hat
  return (
    `<g class="sm sm${k + 1}" data-stage="${stage}" transform="translate(${x} ${y}) scale(1.05) translate(-55 -140)">` +
    `<ellipse class="ssh" cx="55" cy="140" rx="34" ry="6"/>` +
    pop(1, base) +
    (stage >= 2 ? pop(2, middle) : '') +
    (stage >= 3 ? pop(3, arms + head) : '') +
    `</g>`
  )
}

// Новогодняя елка: отдельная ель в правом поле (видна рядом с колонкой чата), позади
// снеговиков. Игрушки висят в заранее выбранных местах снизу вверх; на 12-й появляется
// звезда, на 24-й игрушки мерцают и ель обвивает тонкая гирлянда
const TREE_BODY = 'M1300 640L1338 742H1262ZM1300 690L1352 802H1248ZM1300 745L1366 866H1234ZM1300 800L1378 926H1222Z'
const TREE_CAPS = 'M1300 640l9 20q-9 -5 -18 0ZM1300 690l11 24q-11 -6 -22 0ZM1300 745l13 28q-13 -7 -26 0Z'
const ORN_SPOTS: readonly (readonly [number, number])[] = [
  [1298, 908], [1318, 896], [1285, 890], [1334, 878], [1300, 876], [1272, 858],
  [1322, 846], [1290, 836], [1260, 826], [1340, 828], [1308, 812], [1280, 800],
  [1324, 786], [1296, 776], [1270, 770], [1342, 764],
  [1312, 744], [1290, 734], [1330, 722], [1300, 714], [1284, 702], [1314, 696],
  [1304, 668], [1294, 658],
]

function newYearTree(count: number, fresh: boolean): string {
  const n = Math.max(0, Math.min(24, Math.floor(count)))
  let out = `<g class="xtree"><rect class="xk" x="1292" y="924" width="16" height="16"/><path class="xt" d="${TREE_BODY}"/><path class="cap" d="${TREE_CAPS}"/>`
  if (n >= 24) out += '<path class="tg" d="M1268 760Q1300 780 1332 760M1250 808Q1300 832 1350 808M1236 862Q1300 888 1364 862"/>'
  for (let i = 0; i < n; i++) {
    const spot = ORN_SPOTS[i]
    if (spot === undefined) continue
    const isNew = fresh && i === n - 1
    const cls = `o${i % 5}${n >= 24 ? ` tk t${i % 6}` : ''}${isNew ? ' ofr' : ''}`
    out += `<circle class="${cls}" cx="${spot[0]}" cy="${spot[1]}" r="4.5"/>`
  }
  if (n >= 12) out += '<path class="tsr" d="M1300 618L1304 630L1317 630L1306 637L1310 650L1300 642L1290 650L1294 637L1283 630L1296 630Z"/>'
  return out + '</g>'
}

function snowmen(snow: Snow): string {
  const balls = Math.max(0, Math.min(9, Math.floor(snow.balls)))
  if (balls === 0) return ''
  const scarf = snow.scarf ?? '#c8323f'
  const newest = Math.floor((balls - 1) / 3)
  const defs =
    `<defs><radialGradient id="sn" cx=".36" cy=".32" r=".85"><stop offset="0" class="n1"/><stop offset=".55" class="n2"/><stop offset="1" class="n3"/></radialGradient></defs>`
  let out = ''
  for (let k = 0; k < 3; k++) {
    const stage = Math.max(0, Math.min(3, balls - k * 3))
    if (stage > 0) out += snowman(k, stage, snow.fresh && snow.melt !== true && k === newest, scarf)
  }
  return defs + (snow.melt === true ? `<g class="smelt">${out}</g>` : out)
}

const cache = new Map<string, string>()

export function sceneSvg(mood: SceneMood, spark: Spark, snow: Snow = NO_SNOW): string {
  const balls = Math.max(0, Math.min(9, Math.floor(snow.balls)))
  const key = `${mood}|${spark === null ? '' : `${spark.x},${spark.y},${spark.n}`}|${balls}|${snow.fresh ? 1 : 0}|${snow.scarf ?? ''}|${snow.melt === true ? 1 : 0}|${snow.tree === undefined ? '' : `${Math.min(24, Math.max(0, Math.floor(snow.tree.count)))}${snow.tree.fresh ? 'f' : ''}`}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit

  const sparkSvg =
    spark === null
      ? ''
      : glint(spark.x * VW, spark.y * VH, ['#7ff5c8', '#29c7d6', '#ffffff'][spark.n % 3] ?? '#7ff5c8')

  // Класс яркости: при смене настроения SVG подменяется целиком, поэтому
  // яркое сияние плавно разгорается от прежнего уровня (анимация up)
  const level = mood === 'working' ? ' aur-w' : mood === 'midnight' ? ' aur-m' : ''

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMinYMax slice">` +
    DEFS +
    `<style>${CSS}</style>` +
    SKY +
    `<g class="aura${level}">${AURORA}${mood === 'done' ? WAVE : ''}</g>` +
    MOON +
    LAND +
    `<g class="aura${level}">${REFLECT}</g>` +
    FRONT +
    newYearTree(snow.tree?.count ?? 0, snow.tree?.fresh === true) +
    snowmen(snow) +
    (mood === 'midnight' ? FIREWORKS : '') +
    sparkSvg +
    (mood === 'snowball' ? SNOWBALL : '') +
    `</svg>`

  if (cache.size > 40) cache.clear()
  cache.set(key, svg)
  return svg
}
