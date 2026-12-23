import type { Settings } from '@shared/types'

/** The active background photo carries its own accent colour; without one the global accent wins. */
export function activeAccent(s: Pick<Settings, 'accent' | 'backgrounds' | 'activeBackground'>): string {
  return s.backgrounds.find((b) => b.file === s.activeBackground)?.accent || s.accent
}

export function applyTheme(accent: string, theme: 'dark' | 'light' | 'system') {
  const root = document.documentElement
  root.style.setProperty('--accent', accent)
  const resolved = theme === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : theme
  root.setAttribute('data-theme', resolved)
}
