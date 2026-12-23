import { useState } from 'react'
import { Bell, Brain, CalendarDays, FileText, Fingerprint, Mic, Settings as Cog, ShieldCheck, Trash2, UserRound, Zap } from 'lucide-react'
import { api, IPC } from '../api'
import { useApp, useT } from '../store'

export function ProfilePage() {
  const { t, locale } = useT()
  const settings = useApp((s) => s.settings)
  const patch = useApp((s) => s.patchSettings)
  const voice = useApp((s) => s.voiceId)
  const assets = useApp((s) => s.assets)
  const progress = useApp((s) => s.progress)
  const download = useApp((s) => s.downloadAssets)
  const loadVoice = useApp((s) => s.loadVoiceId)
  const setPage = useApp((s) => s.setPage)
  const routines = useApp((s) => s.routines)
  const memory = useApp((s) => s.memory)
  const threads = useApp((s) => s.threads)
  const notes = useApp((s) => s.notes)
  const events = useApp((s) => s.calendar)
  const [name, setName] = useState(settings.character.ownerName)
  const [confirmReset, setConfirmReset] = useState(false)

  const model = assets.find((a) => a.id === 'speaker-campplus')
  const downloading = progress['speaker-campplus'] && progress['speaker-campplus'].phase !== 'done' && progress['speaker-campplus'].phase !== 'error'
  const gate = settings.ownerGate

  const start = async () => {
    const r = await api.invoke(IPC.voiceIdEnroll)
    if (r && r.ok === false) {
      // model missing: fetch it first, then start again
      if (r.error === 'model-missing') {
        await download(['speaker-campplus'])
        await loadVoice()
        await api.invoke(IPC.voiceIdEnroll)
      }
    }
    await loadVoice()
  }

  const saveName = async () => {
    await patch({ character: { ...settings.character, ownerName: name.trim() } })
    if (voice?.enrolled) await api.invoke(IPC.voiceIdRename, name.trim() || voice.name)
    await loadVoice()
  }

  const initials = (settings.character.ownerName || (locale === 'ru' ? 'Хозяин' : 'Owner'))
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const stats = [
    { icon: MessageSquareIcon, value: threads.threads.length, label: t('profile.chats'), page: 'assistant' as const },
    { icon: Zap, value: routines.length, label: t('profile.commands'), page: 'routines' as const },
    { icon: Brain, value: memory.length, label: t('profile.memories'), page: 'memory' as const },
    { icon: FileText, value: notes.length, label: t('profile.notes'), page: 'editor' as const },
    { icon: CalendarDays, value: events.length, label: t('profile.events'), page: 'calendar' as const }
  ]

  return (
    <div className="page profile-page">
      <div className="profile-grid">
        <section className="glass profile-card">
          <div className="avatar">{initials}</div>
          <h2>{settings.character.ownerName || (locale === 'ru' ? 'Хозяин' : 'Owner')}</h2>
          <div className="profile-role">
            <ShieldCheck size={13} /> {locale === 'ru' ? 'Владелец Джарвиса' : 'Jarvis owner'}
          </div>
          <label className="field-label">{t('profile.name')}</label>
          <div className="profile-name-row">
            <input className="input" value={name} placeholder={locale === 'ru' ? 'Как вас зовут?' : 'Your name'} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void saveName()} />
            <button className="btn primary sm" onClick={() => void saveName()}>
              {t('profile.save')}
            </button>
          </div>
          <div className="profile-links">
            <button onClick={() => setPage('settings')}>
              <Cog size={14} /> {t('nav.settings')}
            </button>
            <button onClick={() => setPage('character')}>
              <UserRound size={14} /> {t('nav.character')}
            </button>
            <button onClick={() => setPage('memory')}>
              <Brain size={14} /> {t('nav.memory')}
            </button>
          </div>
        </section>

        <section className={'glass voice-card' + (voice?.enrolled ? ' enrolled' : '')}>
          <header className="voice-head">
            <div>
              <div className="voice-kicker">
                <i /> {t('profile.voiceProtocol')}
              </div>
              <h2>{voice?.enrolled ? t('profile.voiceDone') : voice?.enrolling ? t('profile.voiceRecording') : t('profile.voiceNone')}</h2>
            </div>
            <span className="voice-badge">VOICE ID · {voice?.id || '—'}</span>
          </header>

          <div className="voice-body">
            <div className={'voice-radar' + (voice?.enrolled ? ' on' : '') + (voice?.enrolling ? ' live' : '')}>
              <div className="vr-ring r1" />
              <div className="vr-ring r2" />
              <div className="vr-ring r3" />
              <div className="vr-sweep" />
              <div className="vr-bars">
                {Array.from({ length: 36 }, (_, i) => (
                  <i key={i} style={{ transform: `rotate(${i * 10}deg)`, ['--h' as any]: `${10 + ((i * 13) % 26)}px` }} />
                ))}
              </div>
              <div className="vr-core">
                <Fingerprint size={26} />
              </div>
            </div>

            <div className="voice-info">
              <div className="voice-name">{voice?.name || (locale === 'ru' ? 'Голос не записан' : 'No voice saved')}</div>
              <p className="voice-note">
                {voice?.enrolled
                  ? t('profile.voiceHint')
                  : t('profile.voiceIntro')}
              </p>
              {voice?.enrolling && (
                <div className="voice-progress">
                  <div className="bar">
                    <i style={{ width: Math.round(((voice.progress || 0) / (voice.needed || 5)) * 100) + '%' }} />
                  </div>
                  <span>
                    {voice.progress} / {voice.needed}
                  </span>
                </div>
              )}
              <div className="voice-actions">
                {voice?.enrolling ? (
                  <button className="btn" onClick={() => void api.invoke(IPC.voiceIdCancel).then(loadVoice)}>
                    {t('profile.voiceCancel')}
                  </button>
                ) : (
                  <button className="btn primary" onClick={() => void start()} disabled={!!downloading}>
                    <Mic size={15} /> {downloading ? t('profile.voiceDownloading') : voice?.enrolled ? t('profile.voiceReRecord') : model?.installed ? t('profile.voiceRecord') : t('profile.voiceDownload')}
                  </button>
                )}
                {voice?.enrolled && !confirmReset && (
                  <button className="btn sm danger" onClick={() => setConfirmReset(true)}>
                    <Trash2 size={14} /> {t('profile.voiceReset')}
                  </button>
                )}
                {voice?.enrolled && confirmReset && (
                  <button className="btn sm danger" onClick={() => void api.invoke(IPC.voiceIdReset).then(() => { setConfirmReset(false); void loadVoice() })}>
                    {t('profile.voiceResetConfirm')}
                  </button>
                )}
              </div>

              <label className="field-label">{t('profile.gate')}</label>
              <div className="seg voice-gate">
                {(['off', 'warn', 'ignore'] as const).map((g) => (
                  <button key={g} className={gate === g ? 'on' : ''} onClick={() => void patch({ ownerGate: g })}>
                    {t('profile.gate.' + g)}
                  </button>
                ))}
              </div>
              <small className="voice-gate-hint">{t('profile.gateHint')}</small>
            </div>
          </div>
        </section>

        <section className="profile-stats">
          {stats.map(({ icon: Icon, value, label, page }) => (
            <button key={label} className="glass stat-card" onClick={() => setPage(page)}>
              <Icon size={18} />
              <b>{value}</b>
              <span>{label}</span>
            </button>
          ))}
        </section>

        <section className="glass profile-card wide">
          <h3>
            <Bell size={15} /> {t('profile.reminders')}
          </h3>
          <p className="voice-note">{t('profile.remindersHint')}</p>
          <button className="btn sm" onClick={() => setPage('calendar')}>
            <CalendarDays size={14} /> {t('profile.openCalendar')}
          </button>
        </section>
      </div>
    </div>
  )
}

function MessageSquareIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  )
}
