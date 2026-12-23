import { useMemo, useState } from 'react'
import { Bell, BellOff, CalendarPlus, Check, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import type { CalendarEvent } from '@shared/types'
import { api, IPC } from '../api'
import { useApp, useT } from '../store'

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function CalendarPage() {
  const { t, locale } = useT()
  const events = useApp((s) => s.calendar)
  const load = useApp((s) => s.loadCalendar)
  const [cursor, setCursor] = useState(() => new Date())
  const [selected, setSelected] = useState(() => ymd(new Date()))
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('09:00')
  const [note, setNote] = useState('')
  const [remind, setRemind] = useState(true)

  const loc = locale === 'ru' ? 'ru-RU' : 'en-GB'
  const monthLabel = cursor.toLocaleDateString(loc, { month: 'long', year: 'numeric' })
  const weekdays = useMemo(() => {
    const base = new Date(2024, 0, 1) // a Monday
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base)
      d.setDate(base.getDate() + i)
      return d.toLocaleDateString(loc, { weekday: 'short' })
    })
  }, [loc])

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
    const offset = (first.getDay() + 6) % 7 // Monday first
    const start = new Date(first)
    start.setDate(1 - offset)
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d
    })
  }, [cursor])

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>()
    for (const e of events) {
      const list = m.get(e.date) ?? []
      list.push(e)
      m.set(e.date, list)
    }
    return m
  }, [events])

  const dayEvents = byDay.get(selected) ?? []
  const today = ymd(new Date())
  const upcoming = events.filter((e) => !e.done && (e.date > today || (e.date === today && (!e.time || e.time >= new Date().toTimeString().slice(0, 5))))).slice(0, 5)

  const add = async () => {
    if (!title.trim()) return
    await api.invoke(IPC.calendarSave, { title: title.trim(), date: selected, time, note: note.trim(), remind, done: false })
    await load()
    setTitle('')
    setNote('')
  }

  return (
    <div className="page cal-page">
      <div className="cal-shell">
        <section className="cal-main glass">
          <header className="cal-head">
            <button className="icon-btn" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
              <ChevronLeft size={18} />
            </button>
            <h2>{monthLabel}</h2>
            <button className="icon-btn" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
              <ChevronRight size={18} />
            </button>
            <button className="btn sm" onClick={() => { const n = new Date(); setCursor(n); setSelected(ymd(n)) }}>
              {t('calendar.today')}
            </button>
          </header>
          <div className="cal-week">
            {weekdays.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="cal-grid">
            {cells.map((d) => {
              const key = ymd(d)
              const inMonth = d.getMonth() === cursor.getMonth()
              const list = byDay.get(key) ?? []
              return (
                <button key={key} className={'cal-day' + (inMonth ? '' : ' dim') + (key === selected ? ' sel' : '') + (key === today ? ' today' : '')} onClick={() => setSelected(key)}>
                  <span className="cal-num">{d.getDate()}</span>
                  <span className="cal-dots">
                    {list.slice(0, 3).map((e) => (
                      <i key={e.id} className={e.done ? 'done' : e.remind ? 'bell' : ''} />
                    ))}
                  </span>
                  {list[0] && <em>{list[0].time ? list[0].time + ' ' : ''}{list[0].title}</em>}
                </button>
              )
            })}
          </div>
        </section>

        <aside className="cal-side">
          <section className="glass cal-panel">
            <h3>
              {new Date(selected + 'T12:00:00').toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h3>
            {dayEvents.length === 0 && <div className="thread-empty">{t('calendar.noEvents')}</div>}
            {dayEvents.map((e) => (
              <div key={e.id} className={'cal-event' + (e.done ? ' done' : '')}>
                <button className="cal-check" onClick={async () => { await api.invoke(IPC.calendarSave, { ...e, done: !e.done }); await load() }}>
                  {e.done ? <Check size={13} /> : null}
                </button>
                <div className="cal-ev-main">
                  <b>{e.title}</b>
                  <small>
                    {e.time || t('calendar.allDay')} {e.note ? '· ' + e.note : ''}
                  </small>
                </div>
                {e.remind ? <Bell size={13} className="cal-bell" /> : <BellOff size={13} className="cal-bell off" />}
                <button className="icon-btn" onClick={async () => { await api.invoke(IPC.calendarDelete, e.id); await load() }}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </section>

          <section className="glass cal-panel">
            <h3>
              <CalendarPlus size={15} /> {t('calendar.add')}
            </h3>
            <input className="input" value={title} placeholder={t('calendar.titlePh')} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void add()} />
            <div className="cal-row">
              <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              <button className={'btn sm' + (remind ? ' primary' : '')} onClick={() => setRemind(!remind)} title={t('calendar.remind')}>
                {remind ? <Bell size={14} /> : <BellOff size={14} />}
              </button>
            </div>
            <input className="input" value={note} placeholder={t('calendar.notePh')} onChange={(e) => setNote(e.target.value)} />
            <button className="btn primary" onClick={() => void add()} disabled={!title.trim()}>
              {t('calendar.save')}
            </button>
          </section>

          <section className="glass cal-panel">
            <h3>{t('calendar.upcoming')}</h3>
            {upcoming.length === 0 && <div className="thread-empty">{t('calendar.nothing')}</div>}
            {upcoming.map((e) => (
              <div key={e.id} className="cal-up" onClick={() => setSelected(e.date)}>
                <span>{new Date(e.date + 'T12:00:00').toLocaleDateString(loc, { day: 'numeric', month: 'short' })}</span>
                <b>{e.title}</b>
                <small>{e.time}</small>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  )
}
