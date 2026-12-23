import { useState } from 'react'
import { AudioLines, Drama, Laugh, Play, Sparkles, Volume2 } from 'lucide-react'
import { api } from '../api'
import { useApp, useT } from '../store'

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={'switch' + (on ? ' on' : '')} onClick={() => onChange(!on)} aria-pressed={on}>
      <i />
    </button>
  )
}

export function CharacterPage() {
  const { t, locale } = useT()
  const settings = useApp((s) => s.settings)
  const patch = useApp((s) => s.patchSettings)
  const c = settings.character
  const set = (p: Partial<typeof c>) => patch({ character: { ...c, ...p } })
  const [previewing, setPreviewing] = useState('')

  const sample = locale === 'ru' ? 'Добрый вечер, сэр. Все системы в норме, готов к работе.' : 'Good evening, sir. All systems nominal, at your service.'
  const preview = async (tone: typeof settings.voiceTone) => {
    setPreviewing(tone)
    await patch({ voiceTone: tone })
    try {
      await api.invoke('voice:preview', sample, settings.voiceRu)
    } finally {
      setTimeout(() => setPreviewing(''), 1500)
    }
  }

  const styles: { id: typeof c.style; icon: typeof Drama; title: string; sub: string }[] = [
    { id: 'butler', icon: Drama, title: t('character.butler'), sub: t('character.butlerSub') },
    { id: 'friendly', icon: Sparkles, title: t('character.friendly'), sub: t('character.friendlySub') },
    { id: 'brief', icon: AudioLines, title: t('character.brief'), sub: t('character.briefSub') },
    { id: 'playful', icon: Laugh, title: t('character.playful'), sub: t('character.playfulSub') }
  ]

  const tones: { id: typeof settings.voiceTone; title: string; sub: string }[] = [
    { id: 'neutral', title: t('character.tone.neutral'), sub: t('character.tone.neutralSub') },
    { id: 'warm', title: t('character.tone.warm'), sub: t('character.tone.warmSub') },
    { id: 'energetic', title: t('character.tone.energetic'), sub: t('character.tone.energeticSub') },
    { id: 'calm', title: t('character.tone.calm'), sub: t('character.tone.calmSub') }
  ]

  return (
    <div className="page character-page">
      <div className="char-scroll">
        <header className="char-head">
          <h1>{t('character.title')}</h1>
          <p>{t('character.sub')}</p>
        </header>

        <section className="glass char-card">
          <h3>{t('character.style')}</h3>
          <div className="char-styles">
            {styles.map(({ id, icon: Icon, title, sub }) => (
              <button key={id} className={'char-style' + (c.style === id ? ' on' : '')} onClick={() => void set({ style: id })}>
                <Icon size={18} />
                <b>{title}</b>
                <small>{sub}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="glass char-card">
          <h3>{t('character.humor')}</h3>
          <div className="char-humor">
            {[0, 1, 2].map((n) => (
              <button key={n} className={'char-humor-btn' + (c.humor === n ? ' on' : '')} onClick={() => void set({ humor: n })}>
                {n === 0 ? '🙂' : n === 1 ? '😏' : '😄'}
                <span>{t('character.humor.' + n)}</span>
              </button>
            ))}
          </div>
          <div className="char-row">
            <div>
              <b>{t('character.address')}</b>
              <small>{t('character.addressHint')}</small>
            </div>
            <div className="seg">
              {(['sir', 'name', 'none'] as const).map((a) => (
                <button key={a} className={c.address === a ? 'on' : ''} onClick={() => void set({ address: a })}>
                  {t('character.address.' + a)}
                </button>
              ))}
            </div>
          </div>
          {c.address === 'name' && (
            <div className="char-row">
              <div>
                <b>{t('profile.name')}</b>
              </div>
              <input className="input" value={c.ownerName} placeholder={t('profile.namePh')} onChange={(e) => void set({ ownerName: e.target.value })} />
            </div>
          )}
          <div className="char-row">
            <div>
              <b>{t('character.initiative')}</b>
              <small>{t('character.initiativeHint')}</small>
            </div>
            <Toggle on={c.initiative} onChange={(v) => void set({ initiative: v })} />
          </div>
          <div className="char-col">
            <b>{t('character.greeting')}</b>
            <small>{t('character.greetingHint')}</small>
            <input className="input" value={c.greeting} placeholder={t('character.greetingPh')} onChange={(e) => void set({ greeting: e.target.value })} />
          </div>
        </section>

        <section className="glass char-card">
          <h3>
            <Volume2 size={16} /> {t('character.voice')}
          </h3>
          <div className="char-row">
            <div>
              <b>{t('character.engine')}</b>
              <small>{t('character.engineHint')}</small>
            </div>
            <div className="char-engine">
              <span className={settings.voiceMode === 'custom' || settings.voiceMode === 'server' ? 'on' : ''}>Fish Audio</span>
              <span className={settings.voiceMode === 'local' ? 'on' : ''}>Piper</span>
            </div>
          </div>
          <div className="char-tones">
            {tones.map(({ id, title, sub }) => (
              <button key={id} className={'char-tone' + (settings.voiceTone === id ? ' on' : '')} onClick={() => void preview(id)}>
                <span className="tone-play">{previewing === id ? <i className="tone-wave" /> : <Play size={13} />}</span>
                <b>{title}</b>
                <small>{sub}</small>
              </button>
            ))}
          </div>
          <p className="char-note">{t('character.voiceNote')}</p>
        </section>
      </div>
    </div>
  )
}
