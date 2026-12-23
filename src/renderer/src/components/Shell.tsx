import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Bell, CalendarDays, Drama, FileText, Home, MessageSquare, Minus, Power, Settings as Cog, Square, User, X, Zap } from 'lucide-react'
import { api, IPC } from '../api'
import { Page, useApp, useT } from '../store'

const items: { id: Page; icon: typeof Home; key: string }[] = [
  { id: 'home', icon: Home, key: 'nav.home' },
  { id: 'assistant', icon: MessageSquare, key: 'nav.chat' },
  { id: 'routines', icon: Zap, key: 'nav.commands' },
  { id: 'editor', icon: FileText, key: 'nav.editor' },
  { id: 'calendar', icon: CalendarDays, key: 'nav.calendar' },
  { id: 'profile', icon: User, key: 'nav.profile' },
  { id: 'character', icon: Drama, key: 'nav.character' },
  { id: 'settings', icon: Cog, key: 'nav.settings' }
]

export function TopNav() {
  const page = useApp((s) => s.page)
  const setPage = useApp((s) => s.setPage)
  const status = useApp((s) => s.status)
  const { t, locale } = useT()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  const listening = status.state === 'listening' || status.state === 'wake'
  return (
    <header className="topbar">
      <div className="top-brand">
        <span className={'brand-dot' + (listening ? ' on' : '')} />
        JARVIS
      </div>
      <nav className="topnav">
        {items.map(({ id, icon: Icon, key }) => (
          <button key={id} className={'topnav-item' + (page === id ? ' on' : '')} onClick={() => setPage(id)}>
            {page === id && <motion.span layoutId="topnav-pill" className="topnav-pill" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
            <Icon size={15} strokeWidth={1.8} />
            <span>{t(key)}</span>
          </button>
        ))}
      </nav>
      <div className="top-right">
        <span className="clock">{now.toLocaleTimeString(locale === 'ru' ? 'ru-RU' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
        <button className="round" title={t('nav.settings')} onClick={() => setPage('settings')}>
          <Bell size={16} />
        </button>
        <button className="round" title={t('ui.ghost')} onClick={() => api.send(IPC.window, 'hideMain')}>
          <Power size={16} />
        </button>
        <div className="winbtns">
          <button title={t('ui.minimize')} onClick={() => api.send(IPC.window, 'minimize')}>
            <Minus size={15} />
          </button>
          <button onClick={() => api.send(IPC.window, 'maximize')}>
            <Square size={11} />
          </button>
          <button className="close" title={t('ui.close')} onClick={() => api.send(IPC.window, 'close')}>
            <X size={15} />
          </button>
        </div>
      </div>
    </header>
  )
}
