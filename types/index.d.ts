export type WinterMood = 'idle' | 'working' | 'done' | 'midnight' | 'snowball'
export type BuddyMood = 'idle' | 'working' | 'done' | 'oops'
export type BuddyAct = 'none' | 'wave' | 'jump' | 'sneeze' | 'hatoff' | 'throw' | 'gift' | 'wake' | 'cheer' | 'ouch'
export type GarlandMode = 'color' | 'warm' | 'aurora' | 'run' | 'candy' | 'ice'

declare module 'claude-code' {
  interface PluginState {
    'winter-theme': {
      // фон: настроение сцены
      mood: WinterMood
      // талисман: настроение и число вызванных инструментов
      buddyMood: BuddyMood
      buddyTools: number
      // полоса над полем ввода: действие талисмана, его номер (перезапуск анимации),
      // число нажатий, строка облачка, секунды работы, панель открыта
      buddyAct: BuddyAct
      buddyNonce: number
      buddyFlip: boolean
      buddyPresses: number
      bubbleText: string
      workSecs: number
      controlsOpen: boolean
      // календарь и выбор: открытые дни, текущий наряд (id) и гирлянда
      openedDays: number[]
      outfitId: string
      garlandMode: GarlandMode
      // поглаживания, сон, термос и подглядывание в поле ввода
      warmth: 0 | 1 | 2
      asleep: boolean
      thermos: boolean
      peek: boolean
      // снеговики: всего шаров 0..18 и шары фона (не больше 9)
      snowmen: number
      snowBack: number
      // счетчик таяния: меняется, когда снеговики дотаяли, чтобы полоса перерисовалась
      meltTick: number
    }
  }
}
