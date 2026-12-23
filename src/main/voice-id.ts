import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { modelsDir } from './models'

/**
 * Owner voiceprint: a speaker-embedding model (CAM++) turns an utterance into a vector;
 * the stored average of the owner's enrolment phrases is compared by cosine similarity.
 * Everything stays on the PC in owner-voice.json.
 */

export const VOICE_MODEL = 'speaker/3dspeaker_speech_campplus_sv_en_voxceleb_16k.onnx'

interface Profile {
  name: string
  embeddings: number[][]
  threshold: number
  createdAt: number
  updatedAt: number
}

const SR = 16000

function normalize(v: Float32Array | number[]): number[] {
  let n = 0
  for (let i = 0; i < v.length; i++) n += v[i] * v[i]
  n = Math.sqrt(n) || 1
  const out = new Array<number>(v.length)
  for (let i = 0; i < v.length; i++) out[i] = v[i] / n
  return out
}

function dot(a: number[], b: number[]): number {
  let s = 0
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i++) s += a[i] * b[i]
  return s
}

function mean(list: number[][]): number[] {
  const out = new Array<number>(list[0]?.length ?? 0).fill(0)
  for (const e of list) for (let i = 0; i < out.length; i++) out[i] += e[i] / list.length
  return normalize(out)
}

export class VoiceId {
  private extractor: any = null
  private profile: Profile | null = null
  /** embeddings of the enrolment in progress */
  private pending: number[][] = []

  constructor(private base: string) {
    this.load()
  }

  private file() {
    return join(this.base, 'owner-voice.json')
  }

  private load() {
    try {
      if (existsSync(this.file())) this.profile = JSON.parse(readFileSync(this.file(), 'utf8')) as Profile
    } catch {
      this.profile = null
    }
  }

  private save() {
    if (!this.profile) return
    const f = this.file()
    mkdirSync(dirname(f), { recursive: true })
    const tmp = f + '.tmp'
    writeFileSync(tmp, JSON.stringify(this.profile, null, 2), 'utf8')
    renameSync(tmp, f)
  }

  modelPath() {
    return join(modelsDir(this.base), VOICE_MODEL)
  }

  installed() {
    return existsSync(this.modelPath())
  }

  private ensure() {
    if (this.extractor || !this.installed()) return this.extractor
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const sherpa = require('sherpa-onnx-node')
      this.extractor = new sherpa.SpeakerEmbeddingExtractor({ model: this.modelPath(), numThreads: 1, debug: false, provider: 'cpu' })
    } catch (e) {
      console.warn('[voice-id] model failed to load:', (e as Error).message)
      this.extractor = null
    }
    return this.extractor
  }

  /** 16 kHz mono float samples → normalised embedding (null when too short / no model). */
  embed(samples: Float32Array): number[] | null {
    const ex = this.ensure()
    if (!ex) return null
    if (samples.length < SR * 0.6) {
      if (!this.warnedShort) {
        this.warnedShort = true
        console.warn(`[voice-id] audio too short: ${(samples.length / SR).toFixed(2)} s`)
      }
      return null
    }
    try {
      const stream = ex.createStream()
      stream.acceptWaveform({ sampleRate: SR, samples })
      if (!ex.isReady(stream)) {
        if (!this.warnedReady) {
          this.warnedReady = true
          console.warn(`[voice-id] extractor not ready for ${(samples.length / SR).toFixed(2)} s of audio`)
        }
        return null
      }
      // false: copy into a normal buffer (Electron forbids external array buffers)
      return normalize(ex.compute(stream, false) as Float32Array)
    } catch (e) {
      if (!this.warnedError) {
        this.warnedError = true
        console.warn('[voice-id] embedding failed:', (e as Error)?.stack || e)
      }
      return null
    }
  }

  private warnedShort = false
  private warnedReady = false
  private warnedError = false

  get enrolled() {
    return !!this.profile?.embeddings.length
  }

  get name() {
    return this.profile?.name || ''
  }

  get samples() {
    return this.profile?.embeddings.length || 0
  }

  get threshold() {
    return this.profile?.threshold ?? 0.45
  }

  /** Short public id of the stored voiceprint (never the embeddings themselves). */
  fingerprint(): string {
    if (!this.profile?.embeddings.length) return ''
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const h = require('crypto').createHash('sha1').update(JSON.stringify(this.profile.embeddings)).digest('hex').toUpperCase()
    return `${h.slice(0, 4)}-${h.slice(4, 6)}`
  }

  startEnrolment() {
    this.pending = []
  }

  /** Adds one phrase; returns how many were collected. */
  addSample(samples: Float32Array): number | null {
    const e = this.embed(samples)
    if (!e) return null
    this.pending.push(e)
    return this.pending.length
  }

  get pendingCount() {
    return this.pending.length
  }

  /** Average the enrolment and calibrate the acceptance threshold from how close the phrases are. */
  finishEnrolment(name: string): boolean {
    if (this.pending.length < 3) return false
    let pairs = 0
    let n = 0
    for (let i = 0; i < this.pending.length; i++)
      for (let j = i + 1; j < this.pending.length; j++) {
        pairs += dot(this.pending[i], this.pending[j])
        n++
      }
    const consistency = n ? pairs / n : 0.5
    const threshold = Math.max(0.3, Math.min(0.55, consistency * 0.6))
    const now = Date.now()
    this.profile = { name: name || 'Хозяин', embeddings: this.pending, threshold, createdAt: this.profile?.createdAt || now, updatedAt: now }
    this.pending = []
    this.save()
    return true
  }

  cancelEnrolment() {
    this.pending = []
  }

  verify(samples: Float32Array): { ok: boolean; score: number } | null {
    if (!this.profile?.embeddings.length) return null
    const e = this.embed(samples)
    if (!e) return null
    const score = dot(e, mean(this.profile.embeddings))
    return { ok: score >= this.profile.threshold, score }
  }

  rename(name: string) {
    if (!this.profile) return
    this.profile.name = name
    this.profile.updatedAt = Date.now()
    this.save()
  }

  reset() {
    this.profile = null
    this.pending = []
    try {
      writeFileSync(this.file(), 'null', 'utf8')
    } catch {}
  }
}
