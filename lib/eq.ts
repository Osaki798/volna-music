export type EqSettings = {
  enabled: boolean
  preset: string
  gains: number[]
}

export type EqBand = {
  freq: number
  label: string
  type: BiquadFilterType
  q?: number
}

export const EQ_MIN = -12
export const EQ_MAX = 12
export const EQ_PRESET_CUSTOM = 'custom'

export const EQ_BANDS: EqBand[] = [
  { freq: 60, label: '60', type: 'lowshelf' },
  { freq: 230, label: '230', type: 'peaking', q: 1.2 },
  { freq: 910, label: '910', type: 'peaking', q: 1.4 },
  { freq: 3600, label: '3.6k', type: 'peaking', q: 1.4 },
  { freq: 14000, label: '14k', type: 'highshelf' },
]

export const EQ_PRESETS: { id: string; name: string; gains: number[] }[] = [
  { id: 'flat', name: 'Ровный', gains: [0, 0, 0, 0, 0] },
  { id: 'bass', name: 'Бас', gains: [8, 4, 0, -1, -2] },
  { id: 'vocal', name: 'Вокал', gains: [-2, 0, 4, 5, 2] },
  { id: 'rock', name: 'Рок', gains: [4, 2, -2, 3, 5] },
  { id: 'pop', name: 'Поп', gains: [-1, 2, 4, 3, -1] },
  { id: 'electro', name: 'Электро', gains: [5, 3, 0, 2, 5] },
]

export const DEFAULT_EQ: EqSettings = { enabled: false, preset: 'flat', gains: [0, 0, 0, 0, 0] }

export function clampGain(value: number): number {
  return Math.max(EQ_MIN, Math.min(EQ_MAX, Math.round(Number.isFinite(value) ? value : 0)))
}

export function sanitizeEq(value: unknown): EqSettings {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_EQ, gains: [...DEFAULT_EQ.gains] }
  }
  const raw = value as Partial<EqSettings>
  const gains = EQ_BANDS.map((_, index) => clampGain(Array.isArray(raw.gains) ? Number(raw.gains[index]) : 0))
  const preset = typeof raw.preset === 'string' ? raw.preset : 'flat'
  const known = preset === EQ_PRESET_CUSTOM || EQ_PRESETS.some((item) => item.id === preset)
  return { enabled: raw.enabled === true, preset: known ? preset : EQ_PRESET_CUSTOM, gains }
}

export function eqPresetName(eq: EqSettings): string {
  if (!eq.enabled) return 'Выключен'
  return EQ_PRESETS.find((item) => item.id === eq.preset)?.name ?? 'Своя настройка'
}

export function applyEqGain(filter: BiquadFilterNode, ctx: AudioContext, value: number) {
  try {
    filter.gain.setTargetAtTime(value, ctx.currentTime, 0.02)
  } catch {
    filter.gain.value = value
  }
}
