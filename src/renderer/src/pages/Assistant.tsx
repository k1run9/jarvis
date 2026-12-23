import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, BellRing, Check, ChevronDown, CloudMoon, History, MessageSquarePlus, Pencil, Trash2, Eye, FileText, Globe, Keyboard, Loader2, Mic, MousePointer2, PenLine, Plus, Search, Square, Terminal, Wrench, Volume2, X, Brain, Zap, Crosshair, MousePointerClick } from 'lucide-react'
import type { AppStatus, ChatItem, HabitSuggestion, ToolEvent } from '@shared/types'
import { Orb } from '../components/Orb'
import { Markdown } from '../components/Markdown'
import { PermissionStack } from '../components/Overlays'
import { api, IPC } from '../api'
import { useApp, useT } from '../store'

const TOOL_ICON: Record<string, typeof Wrench> = {
  bash: Terminal,
  read: FileText,
  write: FileText,
  edit: FileText,
  glob: Search,
  grep: Search,
  webfetch: Globe,
  websearch: Globe,
  jarvis_screenshot: Eye,
  jarvis_screen_text: Eye,
  jarvis_find_on_screen: Search,
  jarvis_ui_elements: Eye,
  jarvis_highlight: Crosshair,
  jarvis_click: MousePointer2,
  jarvis_click_element: MousePointer2,
  jarvis_type: Keyboard,
  jarvis_keys: Keyboard,
  jarvis_remember: Brain,
  jarvis_recall: Brain,
  jarvis_routine_save: Zap,
  jarvis_ask: Mic
}

function toolSummary(t: ToolEvent): string {
  const i: any = t.input || {}
  return t.title || i.command || i.filePath || i.path || i.url || i.query || i.text || i.fact || i.keys || i.name || ''
}

function ToolCard({ tool }: { tool: ToolEvent }) {
  const Icon = TOOL_ICON[tool.tool] || Wrench
  const running = tool.status === 'running' || tool.status === 'pending'
  const [open, setOpen] = useState(false)
  const { t } = useT()
  const input = tool.input && Object.keys(tool.input as object).length ? JSON.stringify(tool.input, null, 2) : ''
  return (
    <div className={'tool enter ' + (running ? 'running' : tool.status === 'error' ? 'error' : '')} onClick={() => setOpen(!open)} style={{ cursor: 'pointer', flexWrap: 'wrap' }}>
      <span className="ico">{running ? <Loader2 size={15} /> : tool.status === 'error' ? <X size={15} /> : <Check size={15} />}</span>
      <Icon size={14} style={{ opacity: 0.7 }} />
      <span className="name">{tool.tool.replace(/^jarvis_/, '')}</span>
      <span className="sub">{toolSummary(tool)}</span>
      <span style={{ color: 'var(--muted)', fontSize: 11 }}>{running ? t('tool.running') : tool.ms ? (tool.ms / 1000).toFixed(1) + 's' : tool.status === 'error' ? t('tool.failed') : ''}</span>
      {open && (
        <div className="tool-detail" onClick={(e) => e.stopPropagation()}>
          {input && (
            <>
              <small>{t('process.input')}</small>
              <pre>{input}</pre>
            </>
          )}
          {tool.output && (
            <>
              <small>{t('process.output')}</small>
              <pre>{tool.output}</pre>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Long answers are shown collapsed (the gist is spoken); expand on demand. */
function Collapsible({ children, done, long }: { children: React.ReactNode; done: boolean; long: boolean }) {
  const [open, setOpen] = useState(false)
  const { t } = useT()
  const clamp = long && !open
  return (
    <>
      <div className={'clamp' + (clamp ? ' on' : '')}>{children}</div>
      {long && done && (
        <button className="more" onClick={() => setOpen(!open)}>
          {open ? t('chat.showLess') : t('chat.showMore')}
        </button>
      )}
    </>
  )
}

function ThinkingPill({ item }: { item: Extract<ChatItem, { kind: 'thinking' }> }) {
  const [open, setOpen] = useState(false)
  const { t } = useT()
  if (!item.text.trim()) return null
  return (
    <div className={'think enter' + (item.done ? '' : ' live')}>
      <button onClick={() => setOpen(!open)}>
        <Brain size={13} />
        <span>{t('chat.thinking')}</span>
        {item.ms ? <em>{(item.ms / 1000).toFixed(1)}s</em> : !item.done ? <em className="dots">…</em> : null}
        <ChevronDown size={13} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />
      </button>
      {open && <div className="think-body">{item.text}</div>}
    </div>
  )
}

function Message({ item }: { item: ChatItem }) {
  switch (item.kind) {
    case 'user':
      return (
        <div className="msg user enter">
          {item.via === 'voice' && <div className="via">🎙 voice</div>}
          {item.text}
        </div>
      )
    case 'assistant':
      if (!item.text.trim()) return null
      return (
        <div className="msg assistant enter">
          <Collapsible done={item.done} long={item.text.length > 360 || item.text.split('\n').length > 7}>
            <Markdown text={item.text} />
          </Collapsible>
          {!item.done && <span className="caret" />}
        </div>
      )
    case 'say':
      return (
        <div className="msg say enter">
          <span className="wave">
            {[0, 0.15, 0.3, 0.1, 0.25].map((d, i) => (
              <i key={i} style={{ animationDelay: `${d}s` }} />
            ))}
          </span>
          <Volume2 size={14} />
          <span>{item.text}</span>
        </div>
      )
    case 'tool':
      return <ToolCard tool={item.tool} />
    case 'thinking':
      return <ThinkingPill item={item} />
    case 'system':
      return <div className="msg system enter">{item.text}</div>
  }
}

function relTime(ts: number, locale: string) {
  const m = Math.round((Date.now() - ts) / 60000)
  if (m < 1) return locale === 'ru' ? 'сейчас' : 'now'
  if (m < 60) return locale === 'ru' ? `${m} мин` : `${m}m`
  const h = Math.round(m / 60)
  if (h < 24) return locale === 'ru' ? `${h} ч` : `${h}h`
  return new Date(ts).toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short' })
}

function ChatSidebar({ onProcess }: { onProcess: () => void }) {
  const { t, locale } = useT()
  const ts = useApp((s) => s.threads)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState('')
  const [draft, setDraft] = useState('')
  const list = ts.threads.filter((th) => !q.trim() || (th.title || t('threads.newTitle')).toLowerCase().includes(q.trim().toLowerCase()))
  const current = ts.threads.find((x) => x.id === ts.currentId)
  const others = list.filter((x) => x.id !== ts.currentId)
  const item = (th: (typeof ts.threads)[number]) => (
    <div
      key={th.id}
      className={'chat-thread' + (th.id === ts.currentId ? ' on' : '')}
      onClick={() => {
        if (editing === th.id) return
        void api.invoke(IPC.threadSwitch, th.id)
      }}
    >
      {editing === th.id ? (
        <input
          className="input"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            void api.invoke(IPC.threadRename, th.id, draft.trim() || th.title)
            setEditing('')
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <>
          <div className="tt">
            <b>{th.title || t('threads.newTitle')}</b>
            <small>{relTime(th.updatedAt, locale)}</small>
          </div>
          <button
            className="icon-btn"
            onClick={(e) => {
              e.stopPropagation()
              setDraft(th.title)
              setEditing(th.id)
            }}
          >
            <Pencil size={12} />
          </button>
          <button
            className="icon-btn"
            onClick={(e) => {
              e.stopPropagation()
              void api.invoke(IPC.threadDelete, th.id)
            }}
          >
            <Trash2 size={12} />
          </button>
        </>
      )}
    </div>
  )
  return (
    <aside className="chat-side glass">
      <button className="chat-new" onClick={() => void api.invoke(IPC.threadNew)}>
        <Plus size={16} /> {t('threads.new')}
        <kbd>Ctrl+N</kbd>
      </button>
      <div className="searchbox chat-search">
        <Search size={14} />
        <input value={q} placeholder={t('threads.search')} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="chat-side-scroll">
        {current && (
          <>
            <div className="chat-side-label">{locale === 'ru' ? 'Текущий' : 'Current'}</div>
            {item(current)}
          </>
        )}
        <div className="chat-side-label">{locale === 'ru' ? 'Раньше' : 'Earlier'}</div>
        {others.length === 0 && <div className="thread-empty">{ts.threads.length ? (locale === 'ru' ? 'Других диалогов нет' : 'No other chats') : t('threads.empty')}</div>}
        {others.map(item)}
      </div>
      <button className="chat-process-link" onClick={onProcess}>
        <History size={14} /> {t('process.title')}
      </button>
    </aside>
  )
}

function LiveSteps({ status }: { status: AppStatus }) {
  const [, tick] = useState(0)
  const started = status.turnStartedAt
  useEffect(() => {
    if (!started) return
    const id = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [started])
  const steps = status.steps
  if (!steps?.length || !started) return null
  const secs = Math.max(0, Math.round((Date.now() - started) / 1000))
  return (
    <div className="live-steps">
      <div className="live-head">
        <span>{secs}s</span>
      </div>
      <AnimatePresence initial={false}>
        {steps.map((s) => (
          <motion.div key={s.id} className={'live-step ' + s.status} initial={{ opacity: 0, x: -8 }} animate={{ opacity: s.status === 'done' ? 0.55 : 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {s.status === 'run' ? <Loader2 size={13} className="spin" /> : s.status === 'done' ? <Check size={13} /> : <X size={13} />}
            <span>{s.label}</span>
            {s.ms ? <em>{(s.ms / 1000).toFixed(1)}s</em> : null}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

function ProcessDrawer({ onClose }: { onClose: () => void }) {
  const { t } = useT()
  const chat = useApp((s) => s.chat)
  let start = 0
  for (let i = chat.length - 1; i >= 0; i--)
    if (chat[i].kind === 'user') {
      start = i
      break
    }
  const turn = chat.slice(start)
  const user = turn.find((c) => c.kind === 'user')
  const thinking = turn.filter((c): c is Extract<ChatItem, { kind: 'thinking' }> => c.kind === 'thinking')
  const steps = turn.filter((c): c is Extract<ChatItem, { kind: 'tool' }> => c.kind === 'tool')
  const [openStep, setOpenStep] = useState('')
  return (
    <motion.div className="process-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
      <motion.aside className="process glass" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 32 }} onMouseDown={(e) => e.stopPropagation()}>
        <header>
          <div>
            <h3>{t('process.title')}</h3>
            {user && user.kind === 'user' && <p>“{user.text.slice(0, 120)}”</p>}
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="process-body">
          {thinking.length === 0 && steps.length === 0 && <div className="thread-empty">{t('process.empty')}</div>}
          {thinking.length > 0 && (
            <section>
              <h4>
                <Brain size={14} /> {t('process.thinking')}
              </h4>
              {thinking.map((th) => (
                <div key={th.id} className="think-body full">
                  {th.text}
                </div>
              ))}
            </section>
          )}
          {steps.length > 0 && (
            <section>
              <h4>
                <Wrench size={14} /> {t('process.steps')} · {steps.length}
              </h4>
              <ol className="timeline">
                {steps.map((st) => {
                  const tool = st.tool
                  const running = tool.status === 'running' || tool.status === 'pending'
                  return (
                    <li key={st.id} className={tool.status} onClick={() => setOpenStep(openStep === st.id ? '' : st.id)}>
                      <div className="row1">
                        <b>{tool.tool.replace(/^jarvis_/, '')}</b>
                        <span>{toolSummary(tool)}</span>
                        <em>{running ? '…' : tool.ms ? (tool.ms / 1000).toFixed(1) + 's' : ''}</em>
                      </div>
                      {openStep === st.id && (
                        <div className="tool-detail">
                          {tool.input != null && Object.keys(tool.input as object).length > 0 ? <pre>{JSON.stringify(tool.input, null, 2)}</pre> : null}
                          {tool.output && <pre>{tool.output}</pre>}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </section>
          )}
        </div>
      </motion.aside>
    </motion.div>
  )
}

export function AssistantPage() {
  const { t, locale } = useT()
  const chat = useApp((s) => s.chat)
  const perms = useApp((s) => s.permissions)
  const status = useApp((s) => s.status)
  const settings = useApp((s) => s.settings)
  const partial = useApp((s) => s.partial)
  const subtitle = useApp((s) => s.subtitle)
  const send = useApp((s) => s.send)
  const [text, setText] = useState('')
  const [habits, setHabits] = useState<HabitSuggestion[]>([])
  const [processOpen, setProcessOpen] = useState(false)
  const feedRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const stick = useRef(true)

  // proactive: a request repeated at this time of day is offered back as a chip, never replayed by itself
  useEffect(() => {
    if (status.state !== 'idle') return
    void api.invoke(IPC.habitsList).then((h) => setHabits(((h as HabitSuggestion[]) ?? []).slice(0, 2)))
  }, [status.state])

  useEffect(() => {
    const el = feedRef.current
    if (el && stick.current) requestAnimationFrame(() => (el.scrollTop = el.scrollHeight))
  }, [chat, perms.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        void api.invoke(IPC.threadNew)
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        void api.invoke(IPC.toggleListen)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const submit = () => {
    if (!text.trim()) return
    void send(text)
    setText('')
    stick.current = true
  }

  const busy = status.state === 'thinking' || status.state === 'speaking' || status.state === 'transcribing'
  const live = partial && (status.state === 'listening' || status.state === 'wake' || status.state === 'idle') ? partial : subtitle || (status.state === 'thinking' && status.activity ? '⚙ ' + status.activity : '')
  const suggestions = [
    { icon: CloudMoon, title: locale === 'ru' ? 'Погода на выходные' : 'Weekend weather', sub: locale === 'ru' ? 'и когда лучше выйти из дома' : 'and when to go out', prompt: locale === 'ru' ? 'Какая погода на выходные? Проверь в интернете.' : 'What is the weather this weekend? Check the web.' },
    { icon: BellRing, title: locale === 'ru' ? 'Напомнить о деле' : 'Remind me', sub: locale === 'ru' ? '«в пятницу в семь — собрать вещи»' : '“Friday at seven — pack the bags”', prompt: locale === 'ru' ? 'Напомни мне: ' : 'Remind me: ' },
    { icon: PenLine, title: locale === 'ru' ? 'Помочь с текстом' : 'Help with text', sub: locale === 'ru' ? 'письмо, пост, перевод' : 'letter, post, translation', prompt: locale === 'ru' ? 'Помоги с текстом: ' : 'Help me with a text: ' },
    { icon: MousePointerClick, title: locale === 'ru' ? 'Сделать на компьютере' : 'Do it on the PC', sub: locale === 'ru' ? 'открыть, найти, включить музыку' : 'open, find, play music', prompt: locale === 'ru' ? 'Открой ' : 'Open ' }
  ]

  return (
    <div className="page chat-page">
      <div className="chat-shell">
        <ChatSidebar onProcess={() => setProcessOpen(true)} />
        <div className="glass chat">
          <div className="chat-top">
            <div className="chat-state">
              <i className={'state-dot ' + status.state} />
              <b>{t('state.' + status.state)}</b>
              {live && <span className="chat-live">{live}</span>}
            </div>
            <div className="chat-chips">
              <span className={'chip ' + (status.listeningForWake ? 'ok' : status.speech === 'missing-models' ? 'bad' : 'warn')}>
                <i className="dot" />
                {status.listeningForWake ? `“${settings.wakePhrases[0] ?? 'jarvis'}”` : status.speech === 'missing-models' ? 'models missing' : 'wake off'}
              </span>
              <span className={'chip ' + (status.opencode === 'ready' || status.opencode === 'sleeping' ? 'ok' : status.opencode === 'error' ? 'bad' : 'warn')}>
                <i className="dot" />
                {settings.model.split('/')[1]}
              </span>
              {status.controlling && (
                <span className="chip warn">
                  <i className="dot" />
                  {locale === 'ru' ? 'управляю ПК' : 'controlling PC'}
                </span>
              )}
            </div>
          </div>

          <div
            className="feed"
            ref={feedRef}
            onScroll={(e) => {
              const el = e.currentTarget
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
            }}
          >
            {chat.length === 0 ? (
              <div className="chat-empty">
                <div className="chat-empty-orb">
                  <Orb state={status.state} size={210} accent={settings.accent} />
                </div>
                <h2>{t('home.empty.title')}</h2>
                <div className="chat-empty-sub">{t('home.empty.sub')}</div>
                <div className="chat-suggest">
                  {suggestions.map(({ icon: Icon, title, sub, prompt }) => (
                    <button key={title} onClick={() => setText(prompt)}>
                      <span className="sug-ico">
                        <Icon size={16} />
                      </span>
                      <span>
                        <b>{title}</b>
                        <small>{sub}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chat.map((c) => <Message key={c.id} item={c} />)
            )}
            <PermissionStack inline />
            <LiveSteps status={status} />
          </div>

          <div className="chat-composer">
            {habits.length > 0 && (
              <div className="habit-row">
                {habits.map((h) => (
                  <div className="habit-chip" key={h.text}>
                    <button
                      className="habit-use"
                      title={t('habits.title')}
                      onClick={() => {
                        setText(h.text)
                        setHabits((list) => list.filter((x) => x.text !== h.text))
                        areaRef.current?.focus()
                      }}
                    >
                      <span className="habit-count">×{h.count}</span> {h.text}
                    </button>
                    <button
                      className="habit-x"
                      title={t('habits.dismiss')}
                      onClick={() => {
                        setHabits((list) => list.filter((x) => x.text !== h.text))
                        void api.invoke(IPC.habitsDismiss, h.text)
                      }}
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="composer-field">
              <textarea
                ref={areaRef}
                rows={1}
                value={text}
                placeholder={t('home.placeholder')}
                onChange={(e) => {
                  setText(e.target.value)
                  e.target.style.height = 'auto'
                  e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    submit()
                  }
                }}
              />
              <button className={'chat-mic' + (status.state === 'listening' ? ' on' : '')} title={t('ui.listen')} onClick={() => api.invoke(IPC.toggleListen)}>
                <Mic size={17} />
              </button>
              {busy ? (
                <button className="chat-send stop" title={t('chat.stop')} onClick={() => api.invoke(IPC.abort)}>
                  <Square size={14} fill="currentColor" />
                </button>
              ) : (
                <button className="chat-send" title={t('ui.send')} onClick={submit} disabled={!text.trim()}>
                  <ArrowUp size={17} />
                </button>
              )}
            </div>
            <div className="chat-keys">
              <span>
                <kbd>Enter</kbd> {locale === 'ru' ? 'отправить' : 'send'}
              </span>
              <span>
                <kbd>Shift+Enter</kbd> {locale === 'ru' ? 'новая строка' : 'new line'}
              </span>
              <span>
                <kbd>Ctrl+Shift+J</kbd> {locale === 'ru' ? 'сказать голосом' : 'say it'}
              </span>
              {partial && <span className="chat-partial">{partial}</span>}
            </div>
          </div>
        </div>
      </div>
      <AnimatePresence>{processOpen && <ProcessDrawer onClose={() => setProcessOpen(false)} />}</AnimatePresence>
    </div>
  )
}
