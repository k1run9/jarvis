// Restores the binary assets (installer icons) that the GitHub push transport cannot carry as text.
// They live base64-encoded in assets/b64/ and are written back only when the target file is missing,
// so a normal local checkout is never overwritten.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const root = process.cwd()
const MAP = {
  'assets/b64/build-icon.ico.b64': 'build/icon.ico',
  'assets/b64/build-installer-sidebar.bmp.b64': 'build/installer-sidebar.bmp',
  'assets/b64/build-installer-header.bmp.b64': 'build/installer-header.bmp',
  'assets/b64/resources-icon.png.b64': 'resources/icon.png',
  'assets/b64/native-installer.ico.b64': 'native/JarvisInstaller/installer.ico'
}

let restored = 0
for (const [src, dst] of Object.entries(MAP)) {
  const target = join(root, dst)
  if (existsSync(target)) continue
  const data = Buffer.from(readFileSync(join(root, src), 'utf8').replace(/\s+/g, ''), 'base64')
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, data)
  restored++
}
console.log(`restore-assets: ${restored} file(s) restored`)
