import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import { EventEmitter } from 'events'
import type { UpdateState } from '../shared/types'

/**
 * Auto-update from GitHub Releases (electron-updater reads latest.yml published by the release workflow).
 * Flow: check → "update available" → user downloads (or auto mode) → "restart to install". The installer is unsigned,
 * so nothing but the release assets of this repository is ever trusted (sha512 from latest.yml is verified).
 * Nothing is installed without asking: "ask" mode asks before downloading, both modes ask before restarting.
 */

export interface UpdatePromptHost {
  /** open (or focus) the update window; it reads the state over IPC and lets the user decide */
  show: () => void
}

export class Updater extends EventEmitter {
  state: UpdateState = { status: 'idle', current: app.getVersion() }
  private timer: NodeJS.Timeout | null = null
  private mode: 'ask' | 'auto' | 'off' = 'ask'
  /** versions already asked about this session, so the 6-hourly check doesn't nag */
  private asked = new Set<string>()
  private host: UpdatePromptHost = { show: () => {} }

  constructor(host?: UpdatePromptHost) {
    super()
    if (host) this.host = host
  }

  /** GitHub repository the releases come from, "owner/repo" ('' = the one baked into the build) */
  private repo = ''

  get supported() {
    return app.isPackaged
  }

  init(mode: 'ask' | 'auto' | 'off', repo?: string) {
    this.mode = mode
    if (repo) this.setRepo(repo)
    if (!this.supported) return
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.allowPrerelease = false
    autoUpdater.logger = { info: (m: any) => console.log('[update]', m), warn: (m: any) => console.warn('[update]', m), error: (m: any) => console.warn('[update]', m), debug: () => {} } as any
    autoUpdater.on('checking-for-update', () => this.set({ status: 'checking' }))
    autoUpdater.on('update-not-available', () => this.set({ status: 'uptodate', checkedAt: Date.now() }))
    autoUpdater.on('update-available', (i) => {
      this.set({ status: 'available', version: i.version, notes: typeof i.releaseNotes === 'string' ? i.releaseNotes.replace(/<[^>]+>/g, '').slice(0, 600) : '', checkedAt: Date.now() })
      if (this.mode === 'auto') void this.download()
      else void this.askDownload(i.version)
    })
    autoUpdater.on('download-progress', (p) => this.set({ status: 'downloading', percent: Math.round(p.percent), bytesPerSecond: Math.round(p.bytesPerSecond) }))
    autoUpdater.on('update-downloaded', (i) => {
      this.set({ status: 'downloaded', version: i.version })
      void this.askRestart(i.version)
    })
    autoUpdater.on('error', (e) => this.set({ status: 'error', error: String(e?.message || e).slice(0, 300) }))
    this.schedule()
  }

  setMode(mode: 'ask' | 'auto' | 'off') {
    this.mode = mode
    this.schedule()
  }

  /** point electron-updater at another GitHub repository ("owner/repo"); a malformed value is ignored */
  setRepo(repo: string) {
    const clean = repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '')
    if (!/^[\w.-]+\/[\w.-]+$/.test(clean) || clean === this.repo) return
    const [owner, name] = clean.split('/')
    this.repo = clean
    if (!this.supported) return
    try {
      autoUpdater.setFeedURL({ provider: 'github', owner, repo: name })
      console.log('[update] repository', clean)
    } catch (e: any) {
      console.warn('[update] bad repository', clean, e?.message || e)
    }
  }

  private schedule() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    if (!this.supported || this.mode === 'off') return
    setTimeout(() => void this.check(true), 20_000) // not during start-up
    this.timer = setInterval(() => void this.check(true), 6 * 3600_000)
  }

  private set(patch: Partial<UpdateState>) {
    this.state = { ...this.state, ...patch, current: app.getVersion() }
    this.emit('state', this.state)
  }

  async check(silent = false) {
    if (!this.supported) {
      this.set({ status: 'unsupported' })
      return this.state
    }
    if (['downloading', 'downloaded'].includes(this.state.status)) return this.state
    try {
      await autoUpdater.checkForUpdates()
    } catch (e: any) {
      if (!silent) this.set({ status: 'error', error: String(e?.message || e).slice(0, 300) })
      else this.set({ status: 'idle' })
    }
    return this.state
  }

  async download() {
    if (this.state.status !== 'available') return this.state
    this.set({ status: 'downloading', percent: 0 })
    try {
      await autoUpdater.downloadUpdate()
    } catch (e: any) {
      this.set({ status: 'error', error: String(e?.message || e).slice(0, 300) })
    }
    return this.state
  }

  private async askDownload(version: string) {
    if (this.asked.has('dl:' + version)) return
    this.asked.add('dl:' + version)
    this.host.show()
  }

  private async askRestart(version: string) {
    if (this.asked.has('in:' + version)) return
    this.asked.add('in:' + version)
    this.host.show()
  }

  install() {
    // silent: no installer window, Jarvis just restarts on the new version
    if (this.state.status === 'downloaded') autoUpdater.quitAndInstall(true, true)
  }
}
