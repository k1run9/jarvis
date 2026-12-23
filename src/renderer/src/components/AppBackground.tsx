import { useEffect, useState } from 'react'
import { api, IPC } from '../api'
import { useApp } from '../store'

/**
 * The photo behind the whole window: the active background from the appearance gallery, darkened by its own dimming
 * so text stays readable. The accent colour is applied by applyTheme (activeAccent).
 */
export function AppBackground() {
  const s = useApp((x) => x.settings)
  const active = s.backgrounds.find((b) => b.file === s.activeBackground)
  const [url, setUrl] = useState('')

  useEffect(() => {
    let live = true
    if (!active) {
      setUrl('')
      return
    }
    void api.invoke(IPC.backgroundsRead, active.file).then((u) => {
      if (live) setUrl((u as string) ?? '')
    })
    return () => {
      live = false
    }
  }, [active?.file])

  useEffect(() => {
    const root = document.documentElement
    if (active && url) {
      root.classList.add('has-bg')
      root.style.setProperty('--bg-dim', String(active.dim))
    } else {
      root.classList.remove('has-bg')
      root.style.removeProperty('--bg-dim')
    }
  }, [active?.file, active?.dim, url])

  if (!active || !url) return null
  return (
    <>
      <div className="bg-photo" style={{ backgroundImage: `url(${url})` }} />
      <div className="bg-dim" />
    </>
  )
}
