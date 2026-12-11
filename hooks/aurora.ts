// Северное сияние и маленький талисман для зимнего фона
// (шейдер темы, язык 'claude-code/shader'). Один проход picture, поверх SVG,
// премультиплицированно, прозрачно везде, где ничего нет.
//
// Контракт значений (values, их задаёт хост через <Shader values={...}>,
// приложение само плавно меняет числа):
//   energy [0, 1] - 1 пока идёт задача. Сияние ярче (альфа до 0.85), талисман
//                   сосредоточен: лучи светлее и чуть качаются, ореол сильнее,
//                   глаза прищурены.
//   pulse  [0, 1] - 1 около 4 с после ответа. Сияние: одна волна света слева
//                   направо. Талисман: радуется (глаза-дуги, подпрыгивает,
//                   яркие лучи, три искорки).
//   day    [0, 1] - 1 светлая схема: сияние не рисуется. Талисман НЕ прячется.
//   sad    [0, 1] - 1 после прерванной задачи: талисман серый, лучи гаснут,
//                   рот вниз, ореола нет.
//   bulbs  [0, 5] - сколько лампочек гирлянды горит (лампочка i горит на
//                   clamp(bulbs - i, 0, 1)).
//   buddy  [0, 1] - 0 полностью прячет талисман и гирлянду (множитель альфы).
//
// Положение талисмана считается из composer (левый, нижний, правый, верхний
// край поля ввода, каждый 0..1) и size (окно в пунктах). Ось y смотрит ВВЕРХ
// и у p.uv, и у composer (нижний край < верхнего), как у сияния.
// Широкое поле справа от ввода (>= ~190 пт): талисман стоит справа, ноги на
// нижней линии ввода. Узкое: сидит на верхнем крае ввода у правого конца.
// Если поля ввода нет (composer пустой), талисман стоит в правом нижнем углу окна.
//
// Проходы (чтобы картинка шла в полном разрешении, sharpness 2.00):
//   1. buffer sky   - сияние в половинном разрешении (мягкое, растяжение незаметно);
//   2. picture      - только выборка буфера sky;
//   3. shapes buddy - талисман рисуется поверх одним маленьким прямоугольником
//                     (cover 0.02: рамка около 104 x 95 пт, это меньше 1% окна),
//                     весь SDF внутри paint, координаты берутся из spot.point.
//
// Только скалярная арифметика и функции модуля: так файл можно прогнать
// на CPU заглушкой модуля и посмотреть картинку без GPU.
// Дёшево: талисман считается только в своей рамке.
// Скорость течения сияния фиксирована (смена скорости дала бы скачок фазы).
// Всё медленное, быстрых миганий нет (правило фильтра мерцаний).

import {
  PI,
  abs,
  clamp,
  buffer,
  composer,
  cos,
  exp,
  floor,
  max,
  min,
  mix,
  mod,
  picture,
  px,
  shader,
  shapes,
  sin,
  size,
  smoothstep,
  sqrt,
  step,
  table,
  time,
  values,
  vec2,
  vec4,
} from 'claude-code/shader'

const v = values({
  energy: [0, 1],
  pulse: [0, 1],
  day: [0, 1],
  sad: [0, 1],
  bulbs: [0, 5],
  buddy: [0, 1],
})

// ---------- Цвета сияния: зелёный нижний край, бирюзовый, фиолетовый ----------
const GR = 0.169
const GG = 0.89
const GB = 0.541 // #2be38a
const TR = 0.161
const TG = 0.78
const TB = 0.839 // #29c7d6
const VR = 0.482
const VG = 0.424
const VB = 0.941 // #7b6cf0

// ---------- Помощники талисмана (всё в единицах эскиза SVG, y вниз) ----------

// Покрытие по расстоянию со знаком d (отрицательное внутри) и шириной края aa.
function cov(d: number, aa: number): number {
  return clamp(0.5 - d / aa, 0, 1)
}

function sdCirc(u: number, w: number, cx: number, cy: number, r: number): number {
  const a = u - cx
  const b = w - cy
  return sqrt(a * a + b * b) - r
}

// Приближённое расстояние до эллипса (хватает для маленьких форм).
function sdEll(u: number, w: number, cx: number, cy: number, rx: number, ry: number): number {
  const a = (u - cx) / rx
  const b = (w - cy) / ry
  return (sqrt(a * a + b * b) - 1) * min(rx, ry)
}

// Расстояние до отрезка (капсула получается вычитанием радиуса).
function sdSeg(u: number, w: number, ax: number, ay: number, bx: number, by: number): number {
  const pa = u - ax
  const pb = w - ay
  const ba = bx - ax
  const bb = by - ay
  const h = clamp((pa * ba + pb * bb) / (ba * ba + bb * bb + 0.0001), 0, 1)
  const ex = pa - ba * h
  const ey = pb - bb * h
  return sqrt(ex * ex + ey * ey)
}

// Расстояние со знаком до полуплоскости ребра a->b (снаружи положительно,
// обход многоугольника по часовой стрелке на экране, y вниз).
function edgeD(u: number, w: number, ax: number, ay: number, bx: number, by: number): number {
  const ex = bx - ax
  const ey = by - ay
  const l = sqrt(ex * ex + ey * ey) + 0.0001
  return ((u - ax) * ey - (w - ay) * ex) / l
}

// Трёхцветный градиент по одному каналу: x0 -> x1 -> x2.
function grad3(a: number, b: number, x0: number, x1: number, x2: number): number {
  return mix(mix(x0, x1, a), x2, b)
}

// Четырёхлучевая искорка (астроида): меньше 0 внутри.
function sdSpark(u: number, w: number, cx: number, cy: number, r: number): number {
  const f = sqrt(abs(u - cx)) + sqrt(abs(w - cy)) - sqrt(r)
  return f * sqrt(r) * 0.8
}

const sky = buffer({ scale: 0.5, filter: 'linear' }, p => {
  const x = p.uv.x
  const y = p.uv.y

  // ===================== Сияние =====================
  // Очень медленное время (полный заметный цикл - минуты, не секунды).
  const t = time * 0.045

  // Нижняя кромка занавеса: три несоизмеримых синуса, видимого повтора нет.
  const edge =
    0.6 +
    0.06 * sin(x * 3.1 + t * 1.0) +
    0.035 * sin(x * 7.3 - t * 0.7 + 1.3) +
    0.018 * sin(x * 13.7 + t * 1.9 + 4.1)

  // Высота над кромкой (отрицательная ниже неё).
  const d = y - edge

  // Лучи: вертикальные полосы, изогнутые низкочастотным синусом (складки ткани).
  const bend = 2.2 * sin(x * 5.0 + t * 1.3) + 1.1 * sin(x * 11.0 - t * 0.9 + 2.0)
  const r1 = 0.5 + 0.5 * sin(x * 34.0 + bend + t * 2.1)
  const r2 = 0.5 + 0.5 * sin(x * 57.0 - bend * 0.6 - t * 1.6 + 1.7)
  const ray = clamp(r1 * 0.65 + r2 * 0.35, 0, 1)
  const rays = smoothstep(0.1, 0.95, ray)

  // Где занавес присутствует: широкие медленные пятна, между ними просветы.
  const patch =
    sin(x * 2.3 + t * 0.9) + 0.6 * sin(x * 4.1 - t * 0.6 + 2.0) + 0.3 * sin(x * 8.7 + t * 0.4)
  const env = smoothstep(-0.9, 0.7, patch)

  // Высота луча зависит от самого луча и немного от energy.
  const reach = 0.1 + 0.26 * ray + 0.07 * v.energy
  const up = clamp(d, 0, 2) / reach
  // Яркий нижний край, плавное затухание вверх.
  const lower = smoothstep(-0.015, 0.05, d)
  const body = exp(-up * 1.5) * lower

  // Широкое мягкое свечение вокруг занавеса (без лучей).
  const haze = exp(-clamp(d, 0, 2) * 3.2) * smoothstep(-0.12, 0.03, d) * 0.22

  const strength = (body * (0.3 + 0.7 * rays) + haze) * env

  // Цвет по высоте над кромкой: зелёный -> бирюзовый -> фиолетовый.
  const hgt = clamp(d, 0, 1)
  const s1 = smoothstep(0.02, 0.2, hgt)
  const s2 = smoothstep(0.15, 0.42, hgt)
  const colR = mix(mix(GR, TR, s1), VR, s2)
  const colG = mix(mix(GG, TG, s1), VG, s2)
  const colB = mix(mix(GB, TB, s1), VB, s2)

  // Зона: ничего ниже ~40% высоты, плавный вход к 58%, мягкое затухание у верха.
  const zone = smoothstep(0.4, 0.58, y) * (1 - smoothstep(0.86, 1.0, y))

  // Одна волна света при pulse: полоса бежит слева направо, пока pulse растёт.
  const center = v.pulse * 1.5 - 0.25
  const dxb = x - center
  const bandAmp = smoothstep(0.0, 0.12, v.pulse) * (1 - smoothstep(0.8, 0.97, v.pulse))
  const band = bandAmp * exp(-dxb * dxb * 22.0)
  const lift = 1 + 0.35 * v.pulse + 1.1 * band

  // Альфа: покой до 0.55, при energy до 0.85, pulse добавляет свет под потолком.
  const cap = 0.55 + 0.3 * v.energy
  const a0 = clamp(strength * zone * lift * cap, 0, 0.9)

  // Очень слабый зелёный отсвет на замёрзшей реке: низ, по центру.
  const rx = x - 0.5
  const river =
    exp(-rx * rx * 28.0) *
    (1 - smoothstep(0.0, 0.09, y)) *
    (0.07 + 0.03 * sin(time * 0.05) + 0.03 * v.energy) *
    (0.6 + 0.4 * env)

  const a = clamp(a0 + river, 0, 0.9)
  const gm = clamp((river / (a + 0.001)) * 2.0, 0, 1)

  // День (светлая схема): сияние не рисуется. Талисман ниже это не учитывает.
  const alpha = a * (1 - v.day)

  // Результат сияния, премультиплицированный.
  return vec4(mix(colR, GR, gm) * alpha, mix(colG, GG, gm) * alpha, mix(colB, GB, gm) * alpha, alpha)
})

// Итог на экране: просто выборка буфера сияния (мягкое, увеличение незаметно).
const aurora = picture(p => sky.sample(p.uv))

// ===================== Талисман =====================
// Положение в пунктах. composer: x левый, y нижний, z правый, w верхний.
const S = 17.5 / 30 // пунктов на единицу эскиза (радиус тела 30 -> 17.5 пт)

// Есть ли поле ввода: composer пустой, пока приложение его не сообщило.
function hasBoxOf(): number {
  return step(0.02, composer.z - composer.x) * step(0.004, composer.w - composer.y)
}
function cxOf(): number {
  const gutter = (1 - composer.z) * size.x
  const wide = smoothstep(185, 195, gutter)
  const byBox = mix(composer.z * size.x - 44, composer.z * size.x + 135, wide)
  // Без поля ввода: правый нижний угол окна.
  return mix(size.x - 90, byBox, hasBoxOf())
}
function floorOf(): number {
  const gutter = (1 - composer.z) * size.x
  const wide = smoothstep(185, 195, gutter)
  const byBox = mix(composer.w * size.y, composer.y * size.y, wide)
  return mix(48, byBox, hasBoxOf())
}
// Талисман виден и без координат поля ввода: тогда он стоит в углу окна.
function masterOf(): number {
  return v.buddy
}

// Рамка талисмана в пунктах: x от cx-51 до cx+51, y от пола-12 до пола+82.
const buddy = shapes(
  { count: 4, cover: 0.02, draw: 'strip', blend: 'over' },
  (vertex: number) => {
    if (masterOf() < 0.001) return { hide: true }
    const fx = mod(vertex, 2)
    const fy = floor(vertex / 2)
    const px0 = cxOf() + (fx * 2 - 1) * 52
    const py0 = floorOf() - 12 + fy * 95
    return { at: vec2((px0 / size.x) * 2 - 1, (py0 / size.y) * 2 - 1) }
  },
  spot => {
  const master = masterOf()
  const cxP = cxOf()
  const floorP = floorOf()
  let oR = 0
  let oG = 0
  let oB = 0
  let oA = 0
  const u = (spot.point.x - cxP) / S
  const wf = (floorP - spot.point.y) / S + 38 // от центра тела, y вниз, без прыжка

  if (master > 0.001 && abs(u) < 88 && wf > -102 && wf < 58) {
    const aa = px / S // ширина края в единицах эскиза

    const e = v.energy
    const pu = v.pulse
    const sad = v.sad
    // Радость не бывает вместе с грустью.
    const hap = pu * (1 - sad)
    const work = e * (1 - hap) * (1 - sad)

    // Прыжок (по sin(PI*pulse): подскок при росте и приземление при спаде),
    // лёгкий подъём в радости и дыхание 1 пт.
    const lift2 = 6 * sin(PI * pu) + 1.5 * hap + 0.8 * sin(time * 0.9)
    const w = wf - lift2 / S

    // Моргание: ~0.15 с раз в 6.3 с.
    const blink = clamp(1 - abs(mod(time, 6.3) - 6.1) / 0.1, 0, 1)
    const eyeOpen = 1 - 0.9 * blink

    // Серость: доля обесцвечивания.
    const gs = 0.75 * sad

    // Составной слой: цвет (r, g, b) с покрытием a поверх накопителя.
    const lay = (r: number, g: number, b: number, a: number): number => {
      oR = r * a + oR * (1 - a)
      oG = g * a + oG * (1 - a)
      oB = b * a + oB * (1 - a)
      oA = a + oA * (1 - a)
      return a
    }
    // Тот же слой, но цвет обесцвечивается при sad.
    const layG = (r: number, g: number, b: number, a: number): number => {
      const l = 0.3 * r + 0.59 * g + 0.11 * b
      return lay(mix(r, l, gs), mix(g, l, gs), mix(b, l, gs), a)
    }

    // ---- Ореол: мягкий тёплый, слабый, не рисуется при sad ----
    const hr = 62 + 10 * e + 14 * hap
    const hd = sqrt(u * u + w * w) / hr
    if (hd < 1) {
      const fall = (1 - hd) * (1 - hd)
      const hs = (0.3 + 0.28 * e + 0.3 * hap) * (1 - sad)
      lay(1.0, mix(0.851, 0.812, e), mix(0.659, 0.44, e), fall * hs * master)
    }

    // ---- Лучи: 7 штук, прямо вниз нет ----
    // Поворот при energy: 22 градуса и лёгкое покачивание (всё по eased e).
    const rot = 0.38 * e + 0.06 * e * sin(time * 0.5)
    const cr = cos(rot)
    const sr = sin(rot)
    const sh = sin(time * 1.2)
    const ch = cos(time * 1.2)
    const rayBr = clamp(0.8 * e + 0.8 * hap, 0, 1)
    const rR = mix(0.941, 1.0, rayBr)
    const rG = mix(0.627, 0.824, rayBr)
    const rB = mix(0.439, 0.478, rayBr)
    const rayFade = (1 - sad) * master
    const rd = sqrt(u * u + w * w)
    if (rd < 62 && rd > 28 && rayFade > 0.001) {
      let rc = 0
      // sin и cos углов лучей 0,45,90,135,225,270,315 градусов.
      const RS = table([0, 0.7071, 1, 0.7071, -0.7071, -1, -0.7071])
      const RC = table([1, 0.7071, 0, -0.7071, -0.7071, 0, 0.7071])
      // Фазы покачивания длины (sin/cos фазы i * 0.9).
      const PS = table([0, 0.7833, 0.9738, 0.4274, -0.4425, -0.9757, -0.7728])
      const PC = table([1, 0.6216, -0.2272, -0.9041, -0.8968, -0.2194, 0.6347])
      for (let i = 0; i < 7; i++) {
        // sin(a + rot), cos(a + rot) по формулам сложения углов.
        const si = RS.at(i) * cr + RC.at(i) * sr
        const ci = RC.at(i) * cr - RS.at(i) * sr
        // Длина: 45 + 4 energy + медленное дрожание.
        const wob = sh * PC.at(i) + ch * PS.at(i)
        const rl = 45 + 4 * e + 1.6 * e * wob
        const dd = sdSeg(u, w, si * 35, -ci * 35, si * rl, -ci * rl) - 5
        rc = max(rc, cov(dd, aa))
      }
      lay(rR, rG, rB, rc * rayFade)
    }

    // ---- Ноги ----
    const feetA = (1 - 0.4 * sad) * master
    const fd = min(sdEll(u, w, -11, 33, 8, 5), sdEll(u, w, 11, 33, 8, 5))
    layG(0.541, 0.247, 0.157, cov(fd, aa) * feetA)

    // ---- Тело: круг R=30, радиальная тень (центр -6,-9, радиус 45) ----
    const bd = sdCirc(u, w, 0, 0, 30)
    const tt = sqrt((u + 6) * (u + 6) + (w + 9) * (w + 9)) / 45
    const ga = clamp(tt / 0.55, 0, 1)
    const gb = clamp((tt - 0.55) / 0.45, 0, 1)
    const dim = 1 - 0.15 * sad
    layG(
      grad3(ga, gb, 0.949, 0.851, 0.722) * dim,
      grad3(ga, gb, 0.635, 0.467, 0.361) * dim,
      grad3(ga, gb, 0.498, 0.341, 0.243) * dim,
      cov(bd, aa) * master,
    )

    // ---- Лицо ----
    // Щёки.
    const ck = min(sdEll(u, w, -17, 7, 4.8, 2.9), sdEll(u, w, 17, 7, 4.8, 2.9))
    const ca = (0.7 + 0.1 * hap) * (1 - 0.55 * work) * (1 - 0.8 * sad)
    lay(0.941, 0.541, 0.502, cov(ck, aa) * ca * master)

    // Глаза-овалы (прищур при energy, ниже при sad), моргание сжимает по высоте.
    const ey = -1 + 2 * e + 4 * sad
    const ery = max((5.2 - 1.0 * e - 1.2 * sad) * eyeOpen, 0.5)
    const ed = min(sdEll(u, w, -10, ey, 3.6, ery), sdEll(u, w, 10, ey, 3.6, ery))
    lay(0.165, 0.102, 0.078, cov(ed, aa) * (1 - hap) * master)
    // Блики глаз: только когда глаза открыты и спокойны.
    const gl = min(sdCirc(u, w, -8.8, ey - 1.8, 1.3), sdCirc(u, w, 11.2, ey - 1.8, 1.3))
    lay(1, 1, 1, cov(gl, aa) * (1 - hap) * (1 - sad) * (1 - 0.6 * e) * eyeOpen * master)

    // Радостные глаза: арки вверх.
    if (hap > 0.01) {
      let ad = 99
      for (let k = 0; k < 2; k++) {
        const ux = u - (k * 20 - 10)
        const wc = -3 * (1 - (ux / 4) * (ux / 4))
        ad = min(ad, max(abs(w - wc) * 0.9 - 1.1, abs(ux) - 4.0))
      }
      lay(0.165, 0.102, 0.078, cov(ad, aa) * hap * master)
    }

    // Брови: ровные при работе, скошенные при грусти.
    const wk = min(sdSeg(u, w, -14, -7, -6, -7), sdSeg(u, w, 14, -7, 6, -7))
    lay(0.165, 0.102, 0.078, cov(wk - 0.9, aa) * work * master)
    const sb = min(sdSeg(u, w, -15, -5, -6, -8), sdSeg(u, w, 15, -5, 6, -8))
    lay(0.165, 0.102, 0.078, cov(sb - 0.9, aa) * sad * master)

    // Рот: улыбка -> ровный -> дуга вниз (непрерывно) и открытый рот в радости.
    const m0 = 7 + 2 * e + 5 * sad
    const cu = 1.5 - 1.5 * e - 3.5 * sad
    const qm = clamp(u / 4, -1, 1)
    const wcm = m0 + cu * (1 - qm * qm)
    const md = max(abs(w - wcm) - 0.9, abs(u) - 4.0)
    lay(0.165, 0.102, 0.078, cov(md, aa) * (1 - hap) * master)
    const q2 = clamp(u / 5, -1, 1)
    const wbo = 6 + 3.6 * (1 - q2 * q2)
    const od = max(max(6 - w, w - wbo), abs(u) - 5)
    lay(0.165, 0.102, 0.078, cov(od, aa) * hap * master)

    // ---- Шарф ----
    const scA = master
    const qs = clamp(u / 26, -1, 1)
    const wt = 14 + 6 * (1 - qs * qs)
    const q3 = clamp(u / 24, -1, 1)
    const wbm = 25 + 5.5 * (1 - q3 * q3)
    const bd2 = max(max(wt - w, w - wbm), abs(u) - 25)
    layG(0.106, 0.561, 0.612, cov(bd2, aa) * scA)
    // Верхний ободок.
    const sd2 = max(abs(w - wt) - 2.5, abs(u) - 26)
    layG(0.161, 0.78, 0.839, cov(sd2, aa) * scA)
    // Свисающий конец: четырёхугольник минус ласточкин вырез.
    const qd = max(
      max(edgeD(u, w, 12, 22, 26, 20), edgeD(u, w, 26, 20, 30, 46)),
      max(edgeD(u, w, 30, 46, 17, 48), edgeD(u, w, 17, 48, 12, 22)),
    )
    const nt = max(
      max(edgeD(u, w, 30, 46, 17, 48), edgeD(u, w, 17, 48, 22, 42)),
      edgeD(u, w, 22, 42, 30, 46),
    )
    layG(0.161, 0.78, 0.839, cov(max(qd, -nt), aa) * scA)

    // ---- Шапка ----
    const hA = master
    // Купол: верхняя половина эллипса.
    const dome = max(sdEll(u, w, 0, -14, 27, 30), w + 14)
    layG(0.161, 0.78, 0.839, cov(dome, aa) * hA)
    // Светлая полоска на куполе.
    const qh = clamp(u / 20, -1, 1)
    const wh = -30 - 4 * (1 - qh * qh)
    const hst = max(abs(w - wh) - 2, abs(u) - 20)
    layG(0.914, 0.965, 0.973, cov(hst, aa) * hA * 0.9)
    // Белый отворот: скруглённая плашка.
    const brim = sdSeg(u, w, -24.5, -14.5, 24.5, -14.5) - 5.5
    // Тонкая холодная кайма, чтобы белое читалось и на светлом фоне.
    layG(0.55, 0.65, 0.78, cov(brim - 1.0, aa) * hA * 0.55)
    layG(0.945, 0.965, 0.984, cov(brim, aa) * hA)
    // Помпон.
    layG(0.55, 0.65, 0.78, cov(sdCirc(u, w, 0, -47, 9), aa) * hA * 0.55)
    layG(0.945, 0.965, 0.984, cov(sdCirc(u, w, 0, -47, 8), aa) * hA)

    // ---- Искорки радости (три штуки, слегка и медленно дышат) ----
    if (hap > 0.01) {
      const tw1 = 0.85 + 0.15 * sin(time * 1.3)
      const tw2 = 0.85 + 0.15 * sin(time * 1.1 + 2.0)
      const tw3 = 0.85 + 0.15 * sin(time * 1.5 + 4.0)
      const s1d = sdSpark(u, wf, -58, -40, 9 * tw1)
      const s2d = sdSpark(u, wf, 56, -52, 7 * tw2)
      const s3d = sdSpark(u, wf, 62, 4, 6 * tw3)
      lay(1.0, 0.914, 0.659, cov(min(s1d, min(s2d, s3d)), aa) * hap * master)
    }

    // ---- Гирлянда над головой: 5 лампочек на слегка провисшей нити ----
    const qg = clamp(u / 40, -1, 1)
    const wire = -86 + 7 * (1 - qg * qg)
    const wd = max(abs(wf - wire) - 0.7, abs(u) - 38)
    lay(0.45, 0.5, 0.52, cov(wd, aa) * 0.75 * master)
    // Цвета включённых: жёлтый, красный, зелёный, синий, жёлтый.
    const LR = table([0.949, 0.886, 0.212, 0.29, 0.949])
    const LG = table([0.761, 0.227, 0.816, 0.525, 0.761])
    const LB = table([0.188, 0.29, 0.478, 0.941, 0.188])
    for (let i = 0; i < 5; i++) {
      const bx = (i - 2) * 18
      const qb = clamp(bx / 40, -1, 1)
      const by = -86 + 7 * (1 - qb * qb) + 5
      const lit = clamp(v.bulbs - i, 0, 1)
      const lr = mix(0.365, LR.at(i), lit)
      const lg = mix(0.435, LG.at(i), lit)
      const lb = mix(0.522, LB.at(i), lit)
      const gd = sqrt((u - bx) * (u - bx) + (wf - by) * (wf - by))
      // Свечение включённой лампочки, затем сама лампочка.
      lay(lr, lg, lb, (1 - smoothstep(4, 11, gd)) * 0.3 * lit * master)
      lay(lr, lg, lb, cov(gd - 4.2, aa) * master)
    }
  }
  return vec4(oR, oG, oB, oA)
})

export default shader({ fps: 30, passes: [sky, aurora, buddy] })
