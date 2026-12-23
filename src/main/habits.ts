import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { dataDir } from './store'
import type { HabitSuggestion } from '../shared/types'

/**
 * Learned habits: a request the user actually made is counted locally (per user, per machine). After it repeats at a
 * similar time of day it is offered back as a one-click chip. Nothing is ever executed by itself, and nothing leaves
 * this computer.
 */
const MAX_ENTRIES = 300
const MIN_REPEAT = 3
const SUGGESTION_GAP_MS = 36 * 60 * 1000
const SAME_ACTION_COOLDOWN_MS = 48 * 60 * 60 * 1000
const MAX_DISMISSALS = 3
const MAX_TEXT = 180

interface HabitEntry {
  text: string
  count: number
  last: number
  hours: number[]
  suggestedAt?: number
}

interface HabitsData {
  version: number
  entries: Record<string, HabitEntry>
  dismissed: Record<string, number>
  lastSuggestion: number
}

export function normalizeHabit(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const emptyData = (): HabitsData => ({ version: 1, entries: {}, dismissed: {}, lastSuggestion: 0 })

export class HabitsStore {
  private data: HabitsData
  constructor(
    private file: string = join(dataDir(), 'habits.json'),
    private clock: () => number = () => Date.now()
  ) {
    this.data = this.load()
  }

  private load(): HabitsData {
    try {
      if (!existsSync(this.file)) return emptyData()
      const raw = JSON.parse(readFileSync(this.file, 'utf8'))
      if (!raw || typeof raw !== 'object') return emptyData()
      const base = emptyData()
      const entries: Record<string, HabitEntry> = {}
      for (const [key, value] of Object.entries(raw.entries ?? {})) {
        const e = value as HabitEntry
        if (!e || typeof e.text !== 'string' || !Number.isFinite(e.count)) continue
        entries[key] = {
          text: e.text,
          count: Math.max(1, Math.round(e.count)),
          last: Number(e.last) || 0,
          hours: Array.isArray(e.hours) && e.hours.length === 24 ? e.hours.map(Number) : new Array(24).fill(0),
          suggestedAt: Number(e.suggestedAt) || undefined
        }
      }
      const dismissed: Record<string, number> = {}
      for (const [key, value] of Object.entries(raw.dismissed ?? {})) if (Number.isFinite(Number(value))) dismissed[key] = Number(value)
      base.entries = entries
      base.dismissed = dismissed
      base.lastSuggestion = Number(raw.lastSuggestion) || 0
      return base
    } catch {
      return emptyData()
    }
  }

  private save(): void {
    try {
      mkdirSync(dirname(this.file), { recursive: true })
      const tmp = this.file + '.tmp'
      writeFileSync(tmp, JSON.stringify(this.data, null, 1), 'utf8')
      renameSync(tmp, this.file)
    } catch (e) {
      console.error('[habits] save failed', e)
    }
  }

  /** A request the user actually made: counted, never executed by itself. */
  record(raw: string): void {
    const text = normalizeHabit(raw)
    if (!text || text.length > MAX_TEXT || text.split(' ').length < 2) return
    const now = this.clock()
    const entry = this.data.entries[text] ?? { text, count: 0, last: 0, hours: new Array(24).fill(0) }
    entry.count += 1
    entry.last = now
    entry.hours[new Date(now).getHours()] += 1
    this.data.entries[text] = entry
    const keys = Object.keys(this.data.entries)
    if (keys.length > MAX_ENTRIES) {
      const keep = keys.sort((a, b) => (this.data.entries[b].last || 0) - (this.data.entries[a].last || 0)).slice(0, MAX_ENTRIES)
      this.data.entries = Object.fromEntries(keep.map((k) => [k, this.data.entries[k]]))
    }
    this.save()
  }

  /** Up to two habits worth offering right now; marks the batch so it is not repeated every turn. */
  suggest(): HabitSuggestion[] {
    const now = this.clock()
    const hour = new Date(now).getHours()
    if (this.data.lastSuggestion && now - this.data.lastSuggestion < SUGGESTION_GAP_MS) return []
    const found: HabitEntry[] = []
    for (const entry of Object.values(this.data.entries)) {
      if (entry.count < MIN_REPEAT) continue
      if ((this.data.dismissed[entry.text] ?? 0) >= MAX_DISMISSALS) continue
      if (entry.suggestedAt && now - entry.suggestedAt < SAME_ACTION_COOLDOWN_MS) continue
      const near = [hour - 1, hour, hour + 1].reduce((sum, h) => sum + (entry.hours[(h + 24) % 24] || 0), 0)
      if (near < MIN_REPEAT) continue
      found.push(entry)
    }
    if (!found.length) return []
    found.sort((a, b) => b.count - a.count)
    const picked = found.slice(0, 2)
    for (const entry of picked) entry.suggestedAt = now
    this.data.lastSuggestion = now
    this.save()
    return picked.map((e) => ({ text: e.text, count: e.count }))
  }

  dismiss(raw: string): void {
    const text = normalizeHabit(raw)
    if (!text) return
    this.data.dismissed[text] = (this.data.dismissed[text] ?? 0) + 1
    this.save()
  }

  count(text: string): number {
    return this.data.entries[normalizeHabit(text)]?.count ?? 0
  }
}
