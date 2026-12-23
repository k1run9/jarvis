import { useEffect, useRef, useState } from 'react'
import { ArrowUp, BellRing, CloudMoon, Mic, MousePointerClick, PenLine, Plus, Square } from 'lucide-react'
import { Orb } from '../components/Orb'
import { Starfield } from '../components/Starfield'
import { api, IPC } from '../api'
import { useApp, useT } from '../store'

interface Stats {
  cpu: number
  ram: { used: number; total: number }
  disk: { free: number; total: number } | null
}

const gb = (n: number) => (n / 1073741824).toFixed(1).replace('.0', '') + ' ГБ'

export function HomePage() {
  const { t, locale } = useT()
  const settings = useApp((s) => s.settings)
  const status = useApp((s) => s.status)
  const send = useApp((s) => s.send)
  const setPage = useApp((s) => s.setPage)
  const [text, setText] = useState('')
  const [stats, setStats] = useState<Stats | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    const load = async () => {
      const r = (await api.invoke(IPC.sysStats).catch(() => null)) as Stats | null
      if (alive && r) setStats(r)
    }
    void load()
    const id = setInterval(load, 2500)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  const hour = new Date().getHours()
  const greeting = hour < 5 ? (locale === 'ru' ? 'Доброй ночи' : 'Good night') : hour < 12 ? (locale === 'ru' ? 'Доброе утро' : 'Good morning') : hour < 18 ? (locale === 'ru' ? 'Добрый день' : 'Good afternoon') : locale === 'ru' ? 'Добрый вечер' : 'Good evening'
  const listening = status.state === 'listening' || status.state === 'wake'
  const busy = status.state === 'thinking' || status.state === 'speaking' || status.state === 'transcribing'
  const submit = () => {
    if (!text.trim()) return
    void send(text)
    setText('')
    setPage('assistant')
  }
  const quick = [
    { icon: CloudMoon, title: locale === 'ru' ? 'Погода на выходные' : 'Weekend weather', prompt: locale === 'ru' ? 'Какая погода на выходные? Проверь в интернете.' : 'What is the weather this weekend? Check the web.', note: locale === 'ru' ? 'и когда лучше выйти из дома' : 'and when to go out' },
    { icon: BellRing, title: locale === 'ru' ? 'Напомнить о деле' : 'Remind me', prompt: locale === 'ru' ? 'Напомни мне: ' : 'Remind me: ', note: locale === 'ru' ? '«в пятницу в семь — собрать вещи»' : '“Friday at seven — pack the bags”' },
    { icon: PenLine, title: locale === 'ru' ? 'Помочь с текстом' : 'Help with text', prompt: locale === 'ru' ? 'Помоги с текстом: ' : 'Help me with a text: ', note: locale === 'ru' ? 'письмо, пост, перевод' : 'letter, post, translation' },
    { icon: MousePointerClick, title: locale === 'ru' ? 'Сделать на компьютере' : 'Do it on the PC', prompt: locale === 'ru' ? 'Открой ' : 'Open ', note: locale === 'ru' ? 'открыть, найти, включить музыку' : 'open, find, play music' }
  ]

  return (
    <div className="page home">
      <div className="home-space">
        <Starfield />
        <div className="home-glow" />
        <div className="home-orb">
          <Orb state={status.state} size={560} accent={settings.accent} />
        </div>
      </div>

      <div className="home-corner tl">
        <div className="corner-head">{locale === 'ru' ? 'Сегодня' : 'Today'}</div>
        <div className="corner-sub">
          {new Date().toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
      </div>

      <div className="home-corner tr">
        <div className="corner-head">{locale === 'ru' ? 'Нагрузка ПК' : 'PC load'}</div>
        {stats ? (
          <div className="load-rows">
            <div className="load-row">
              <span>CPU</span>
              <div className="load-bar"><i style={{ width: Math.max(2, stats.cpu) + '%' }} /></div>
              <b>{stats.cpu}%</b>
            </div>
            <div className="load-row">
              <span>RAM</span>
              <div className="load-bar"><i style={{ width: Math.max(2, Math.round((stats.ram.used / stats.ram.total) * 100)) + '%' }} /></div>
              <b>{gb(stats.ram.used)} / {gb(stats.ram.total)}</b>
            </div>
            {stats.disk && (
              <div className="load-row">
                <span>{locale === 'ru' ? 'Диск' : 'Disk'}</span>
                <div className="load-bar"><i style={{ width: Math.max(2, Math.round(((stats.disk.total - stats.disk.free) / stats.disk.total) * 100)) + '%' }} /></div>
                <b>{gb(stats.disk.free)} {locale === 'ru' ? 'свободно' : 'free'}</b>
              </div>
            )}
          </div>
        ) : (
          <div className="corner-sub">{locale === 'ru' ? 'нет данных' : 'no data'}</div>
        )}
      </div>

      <div className="home-center">
        <h1 className="home-title">{greeting}</h1>
        <div className="home-caption">
          {status.state === 'idle'
            ? locale === 'ru'
              ? 'Я на месте. Зовите, если что.'
              : 'I am here. Call me if you need anything.'
            : t('state.' + status.state)}
        </div>
        <div className={'home-mic' + (listening ? ' listening' : '')}>
          <button className="mic-orb" title={t('ui.listen')} onClick={() => api.invoke(IPC.toggleListen)}>
            <Mic size={22} />
          </button>
          <div className="mic-sep" />
          <input ref={inputRef} value={text} placeholder={locale === 'ru' ? 'Написать Джарвису…' : 'Write to Jarvis…'} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
          <button className="mic-send" onClick={busy ? () => api.invoke(IPC.abort) : submit} title={busy ? t('chat.stop') : t('ui.send')}>
            {busy ? <Square size={14} fill="currentColor" /> : <ArrowUp size={18} />}
          </button>
        </div>
        <div className="home-mic-state">
          <i className={listening ? 'on' : ''} />
          {listening ? (locale === 'ru' ? 'Микрофон · слушает' : 'Microphone · listening') : locale === 'ru' ? 'Микрофон · не слушает' : 'Microphone · idle'}
          <span className="hotkey-hint">{settings.hotkey.replace('Control', 'Ctrl').replace('Alt', 'Alt')}</span>
        </div>
      </div>

      <div className="home-quick">
        <div className="home-quick-head">
          {locale === 'ru' ? 'Быстрые команды' : 'Quick commands'}
          <button title={locale === 'ru' ? 'Все команды' : 'All commands'} onClick={() => setPage('routines')}>
            <Plus size={15} />
          </button>
        </div>
        <div className="home-quick-grid">
          {quick.map(({ icon: Icon, title, prompt, note }) => (
            <button
              key={title}
              className="quick-card"
              onClick={() => {
                setText(prompt)
                inputRef.current?.focus()
              }}
            >
              <span className="quick-ico">
                <Icon size={17} />
              </span>
              <span className="quick-txt">
                <b>{title}</b>
                <small>{note}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
