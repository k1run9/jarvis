import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Download, FilePlus2, FileText, Mic2, Save, Trash2 } from 'lucide-react'
import type { NoteDoc } from '@shared/types'
import { api, IPC } from '../api'
import { useApp, useT } from '../store'

const blank = { title: '', content: '' }

export function EditorPage() {
  const { t, locale } = useT()
  const notes = useApp((s) => s.notes)
  const load = useApp((s) => s.loadNotes)
  const setPage = useApp((s) => s.setPage)
  const send = useApp((s) => s.send)
  const [id, setId] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [dirty, setDirty] = useState(false)
  const [saved, setSaved] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null)

  const open = (n: NoteDoc | typeof blank) => {
    setId('id' in n ? n.id : '')
    setTitle(n.title)
    setContent(n.content)
    setDirty(false)
    setSaved(false)
    setTimeout(() => area.current?.focus(), 30)
  }

  useEffect(() => {
    if (notes.length && !id && !title && !content) open(notes[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes.length])

  const save = async () => {
    if (!title.trim() && !content.trim()) return
    const n = await api.invoke(IPC.notesSave, { id: id || undefined, title: title.trim() || content.trim().split('\n')[0].slice(0, 60) || 'Заметка', content })
    await load()
    if (n?.id) setId(n.id)
    setDirty(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 1400)
  }

  const remove = async () => {
    if (!id) return
    await api.invoke(IPC.notesDelete, id)
    await load()
    setId('')
    setTitle('')
    setContent('')
    setDirty(false)
  }

  const exportNote = async () => {
    if (dirty || !id) await save()
    const n = useApp.getState().notes.find((x) => x.id === id)
    if (n) await api.invoke(IPC.notesExport, n.id)
  }

  const speak = () => {
    if (!content.trim()) return
    setPage('assistant')
    void send(`${locale === 'ru' ? 'Прочитай вслух' : 'Read aloud'}: ${title || '…'}\n\n${content}`)
  }

  const words = useMemo(() => content.trim().split(/\s+/).filter(Boolean).length, [content])

  return (
    <div className="page editor-page">
      <div className="editor-shell">
        <aside className="editor-list glass">
          <div className="editor-list-head">
            <h2>{t('editor.title')}</h2>
            <button className="btn sm primary" onClick={() => open(blank)}>
              <FilePlus2 size={14} /> {t('editor.new')}
            </button>
          </div>
          <div className="editor-list-scroll">
            {notes.length === 0 && <div className="thread-empty">{t('editor.empty')}</div>}
            {notes.map((n) => (
              <button key={n.id} className={'editor-item' + (n.id === id ? ' on' : '')} onClick={() => open(n)}>
                <FileText size={14} />
                <span>
                  <b>{n.title || '…'}</b>
                  <small>
                    {new Date(n.updatedAt).toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short' })} · {n.content.trim().split(/\s+/).filter(Boolean).length} {locale === 'ru' ? 'слов' : 'words'}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className="editor-main glass">
          <div className="editor-tools">
            <input className="editor-title" value={title} placeholder={t('editor.untitled')} onChange={(e) => { setTitle(e.target.value); setDirty(true) }} />
            <span className={'editor-dot' + (dirty ? ' on' : '')} title={dirty ? t('editor.unsaved') : t('editor.saved')} />
            <div className="editor-btns">
              <button className="btn sm" onClick={speak} title={t('editor.speak')}>
                <Mic2 size={14} />
              </button>
              <button className="btn sm" onClick={exportNote} title={t('editor.export')}>
                <Download size={14} />
              </button>
              <button className="btn sm danger" onClick={remove} disabled={!id} title={t('editor.delete')}>
                <Trash2 size={14} />
              </button>
              <button className="btn sm primary" onClick={() => void save()} title="Ctrl+S">
                {saved ? <Check size={14} /> : <Save size={14} />} {saved ? t('editor.savedShort') : t('editor.save')}
              </button>
            </div>
          </div>
          <textarea
            ref={area}
            className="editor-area"
            value={content}
            spellCheck={false}
            placeholder={t('editor.placeholder')}
            onChange={(e) => {
              setContent(e.target.value)
              setDirty(true)
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault()
                void save()
              }
            }}
          />
          <div className="editor-foot">
            <span>{words} {locale === 'ru' ? 'слов' : 'words'} · {content.length} {locale === 'ru' ? 'символов' : 'characters'}</span>
            <span>{t('editor.hint')}</span>
          </div>
        </section>
      </div>
    </div>
  )
}
