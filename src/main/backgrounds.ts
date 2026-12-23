import { dialog } from 'electron'
import { existsSync, mkdirSync, readdirSync, readFileSync, copyFileSync, unlinkSync } from 'fs'
import { createHash } from 'crypto'
import { basename, extname, join } from 'path'
import { dataDir } from './store'
import { resourcePath } from './paths'
import { uniqueByContent } from '../shared/background-order'
import type { BackgroundEntry } from '../shared/types'

/**
 * The appearance gallery. Photos live in the data folder so the user's own imports survive an update; the ones shipped
 * with the app are copied there once. Each entry in the settings carries its own accent colour and dimming.
 */
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp'])
const MIME: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }

export const backgroundsDir = () => join(dataDir(), 'backgrounds')

function imageFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  try {
    return readdirSync(dir).filter((n) => IMAGE_EXT.has(extname(n).toLowerCase()))
  } catch {
    return []
  }
}

function builtinFiles(): string[] {
  try {
    return imageFiles(resourcePath('backgrounds'))
  } catch {
    return []
  }
}

function hashFile(path: string): string | null {
  try {
    return createHash('sha256').update(readFileSync(path)).digest('hex')
  } catch {
    return null
  }
}

/**
 * Copies the shipped photos into the data folder once. A photo the user deleted stays deleted, and a shipped one is
 * not copied again under a new name when the very same bytes are already in the gallery.
 */
export function ensureBackgrounds(hidden: string[] = []): void {
  try {
    mkdirSync(backgroundsDir(), { recursive: true })
    const hiddenSet = new Set(hidden.map((n) => basename(n)))
    const have = new Set(imageFiles(backgroundsDir()).map((n) => hashFile(join(backgroundsDir(), n))).filter(Boolean))
    for (const name of builtinFiles()) {
      if (hiddenSet.has(name)) continue
      const target = join(backgroundsDir(), name)
      if (existsSync(target)) continue
      const source = join(resourcePath('backgrounds'), name)
      const hash = hashFile(source)
      if (hash && have.has(hash)) continue
      copyFileSync(source, target)
      if (hash) have.add(hash)
    }
  } catch (e) {
    console.error('[backgrounds] failed to install built-ins', e)
  }
}

/**
 * The gallery, one tile per photo: hidden files are skipped and byte-identical copies are collapsed into the name the
 * settings use (or the first one seen).
 */
export function listBackgrounds(opts: { hidden?: string[]; preferred?: string[] } = {}): { file: string; name: string; builtin: boolean }[] {
  const hidden = new Set((opts.hidden ?? []).map((n) => basename(n)))
  const builtin = new Set(builtinFiles())
  const dir = backgroundsDir()
  const files = imageFiles(dir).filter((f) => !hidden.has(f))
  const keep = uniqueByContent(
    files,
    (f) => hashFile(join(dir, f)),
    (opts.preferred ?? []).filter((f) => !hidden.has(f))
  )
  return keep
    .map((file) => ({
      file,
      name: basename(file, extname(file)).replace(/[-_]+/g, ' '),
      builtin: builtin.has(file)
    }))
    .sort((a, b) => Number(b.builtin) - Number(a.builtin) || a.name.localeCompare(b.name))
}

/** A data URL for the renderer; only files inside the backgrounds folder are readable. */
export function readBackground(file: string): string | null {
  const safe = basename(String(file || ''))
  if (!safe || !IMAGE_EXT.has(extname(safe).toLowerCase())) return null
  const path = join(backgroundsDir(), safe)
  if (!existsSync(path)) return null
  try {
    return `data:${MIME[extname(safe).toLowerCase()] ?? 'image/jpeg'};base64,${readFileSync(path).toString('base64')}`
  } catch {
    return null
  }
}

export async function pickBackground(): Promise<{ file: string; name: string; builtin: boolean } | null> {
  const result = await dialog.showOpenDialog({
    title: 'Background photo',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
  })
  const source = result.filePaths?.[0]
  if (result.canceled || !source) return null
  try {
    mkdirSync(backgroundsDir(), { recursive: true })
    const ext = extname(source).toLowerCase()
    const stem = basename(source, extname(source))
    let file = basename(source)
    let n = 1
    while (existsSync(join(backgroundsDir(), file))) file = `${stem} (${n++})${ext}`
    copyFileSync(source, join(backgroundsDir(), file))
    return { file, name: stem, builtin: false }
  } catch (e) {
    console.error('[backgrounds] import failed', e)
    return null
  }
}

/**
 * Deletes an imported photo from disk. A shipped one is kept on disk and only hidden: `hidden` tells the caller to add
 * it to the removed list so it does not come back on the next start.
 */
export function removeBackground(file: string): { ok: boolean; hidden: boolean } {
  const safe = basename(String(file || ''))
  if (!safe) return { ok: false, hidden: false }
  if (builtinFiles().includes(safe)) return { ok: true, hidden: true }
  const path = join(backgroundsDir(), safe)
  try {
    if (existsSync(path)) unlinkSync(path)
    return { ok: true, hidden: false }
  } catch {
    return { ok: false, hidden: false }
  }
}

/** Per-photo defaults for a photo that has no saved theme yet. */
export function defaultBackgroundEntry(file: string, name: string, builtin: boolean): BackgroundEntry {
  return { file, name, accent: '#38d6ff', dim: 0.35, builtin }
}

/**
 * The same photo can end up twice under different names (an import of a file that is already there, an update that
 * ships one again). Byte-identical copies are removed; names the settings still use are kept.
 */
export function dedupeBackgrounds(preferred: string[] = []): string[] {
  const dir = backgroundsDir()
  const files = imageFiles(dir)
  const seen = new Map<string, string>()
  const removed: string[] = []
  const order = [...preferred.filter((f) => files.includes(f)), ...files.filter((f) => !preferred.includes(f))]
  for (const file of order) {
    try {
      const hash = createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')
      if (seen.has(hash)) {
        unlinkSync(join(dir, file))
        removed.push(file)
      } else seen.set(hash, file)
    } catch {}
  }
  return removed
}
