/**
 * Keeps one file per byte-identical content. The same photo can end up in the gallery twice under different names
 * (an import of a file that is already there, an update that ships it again), so the list is filtered by content hash.
 * Files the settings still use come first, so the chosen photo keeps its name and accent colour.
 */
export function uniqueByContent(files: string[], hashOf: (file: string) => string | null, preferred: string[] = []): string[] {
  const order = [...preferred.filter((f) => files.includes(f)), ...files.filter((f) => !preferred.includes(f))]
  const seen = new Set<string>()
  const keep: string[] = []
  for (const file of order) {
    const hash = hashOf(file)
    if (!hash || seen.has(hash)) continue
    seen.add(hash)
    keep.push(file)
  }
  return keep
}
