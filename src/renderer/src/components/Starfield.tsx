import { useEffect, useRef } from 'react'

/** Slow drifting starfield with a faint nebula, drawn on a canvas behind the UI. */
export function Starfield({ density = 1, nebula = true }: { density?: number; nebula?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let w = 0
    let h = 0
    const stars: { x: number; y: number; r: number; a: number; s: number; tw: number }[] = []
    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect()
      w = Math.max(1, Math.round(rect?.width ?? window.innerWidth))
      h = Math.max(1, Math.round(rect?.height ?? window.innerHeight))
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      stars.length = 0
      const n = Math.round(((w * h) / 9000) * density)
      for (let i = 0; i < n; i++)
        stars.push({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.15 + 0.25, a: 0.15 + Math.random() * 0.65, s: 0.02 + Math.random() * 0.12, tw: Math.random() * Math.PI * 2 })
    }
    resize()
    const ro = new ResizeObserver(resize)
    if (canvas.parentElement) ro.observe(canvas.parentElement)

    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, w, h)
      if (nebula) {
        const g1 = ctx.createRadialGradient(w * 0.72, h * 0.25, 0, w * 0.72, h * 0.25, Math.max(w, h) * 0.55)
        g1.addColorStop(0, 'rgba(60,120,255,0.075)')
        g1.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = g1
        ctx.fillRect(0, 0, w, h)
        const g2 = ctx.createRadialGradient(w * 0.15, h * 0.8, 0, w * 0.15, h * 0.8, Math.max(w, h) * 0.5)
        g2.addColorStop(0, 'rgba(120,70,255,0.05)')
        g2.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = g2
        ctx.fillRect(0, 0, w, h)
      }
      for (const st of stars) {
        st.y -= st.s * dt * 60
        st.tw += dt * 1.3
        if (st.y < -2) {
          st.y = h + 2
          st.x = Math.random() * w
        }
        const a = st.a * (0.72 + 0.28 * Math.sin(st.tw))
        ctx.fillStyle = `rgba(220,235,255,${a.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [density, nebula])

  return <canvas ref={ref} className="starfield" />
}
