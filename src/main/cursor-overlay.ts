import { BrowserWindow, screen } from 'electron'

/**
 * Jarvis's own mouse pointer, drawn above everything. It glides to the target, presses,
 * ripples and drags - while the real Windows cursor is never moved at all.
 */
const CURSOR_PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:transparent;overflow:hidden}
#t{position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none}
#c{position:fixed;left:0;top:0;width:34px;height:40px;pointer-events:none;opacity:0;transition:opacity .2s;transform-origin:0 0;will-change:transform}
#a{filter:drop-shadow(0 3px 3px rgba(0,0,0,.55)) drop-shadow(0 0 7px rgba(56,214,255,.9))}
.rip{position:fixed;border-radius:50%;border:3px solid #38d6ff;box-shadow:0 0 16px #38d6ff,inset 0 0 8px rgba(56,214,255,.5);pointer-events:none;animation:rip .55s ease-out forwards}
@keyframes rip{from{width:12px;height:12px;margin:-6px 0 0 -6px;opacity:1}to{width:74px;height:74px;margin:-37px 0 0 -37px;opacity:0}}
.tag{position:fixed;font:600 11px/1 "Segoe UI",sans-serif;color:#eaf8ff;background:rgba(4,10,16,.88);border:1px solid #38d6ff;border-radius:7px;padding:4px 7px;letter-spacing:.07em;box-shadow:0 0 12px -2px #38d6ff;white-space:nowrap;pointer-events:none;animation:tag .5s ease-out forwards}
@keyframes tag{from{opacity:1}70%{opacity:1}to{opacity:0}}
</style></head><body>
<canvas id="t"></canvas>
<svg id="c" viewBox="0 0 26 30"><g id="a"><path d="M0 0 L0 20 L5.6 15.4 L9.2 24 L13.4 22.2 L9.9 13.9 L17 13.4 Z" fill="#eaf8ff" stroke="#38d6ff" stroke-width="1.6" stroke-linejoin="round"/></g></svg>
<script>
var cur={x:innerWidth/2,y:innerHeight/2},pressed=false,dragging=false,lastDraw=null;
var c=document.getElementById('c'),cv=document.getElementById('t'),ctx=cv.getContext('2d');
function fit(){cv.width=innerWidth;cv.height=innerHeight}
addEventListener('resize',fit);fit();
function paint(){
  c.style.transform='translate('+cur.x+'px,'+cur.y+'px) scale('+(pressed?0.82:1)+')';
  if(dragging){
    ctx.strokeStyle='rgba(56,214,255,.8)';ctx.lineWidth=2.5;ctx.shadowColor='#38d6ff';ctx.shadowBlur=12;
    ctx.beginPath();
    if(lastDraw)ctx.moveTo(lastDraw.x,lastDraw.y);else ctx.moveTo(cur.x,cur.y);
    ctx.lineTo(cur.x,cur.y);ctx.stroke();
  }
  lastDraw={x:cur.x,y:cur.y};
}
function animTo(x,y,ms){
  var x0=cur.x,y0=cur.y,t0=performance.now();
  function f(now){
    var t=Math.min(1,(now-t0)/Math.max(1,ms));
    var e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
    cur.x=x0+(x-x0)*e;cur.y=y0+(y-y0)*e;paint();
    if(t<1)requestAnimationFrame(f);
  }
  requestAnimationFrame(f);
}
function show(){c.style.opacity='1'}
function ripple(x,y){
  var d=document.createElement('div');d.className='rip';d.style.left=x+'px';d.style.top=y+'px';
  document.body.appendChild(d);setTimeout(function(){d.remove()},600);
}
function tag(x,y,kind){
  if(kind==='hover')return;
  var t=document.createElement('div');t.className='tag';
  t.textContent=kind==='right'?'Джарвис · правая':kind==='double'?'Джарвис · двойной':'Джарвис';
  t.style.left=(x+16)+'px';t.style.top=(y+22)+'px';
  document.body.appendChild(t);setTimeout(function(){t.remove()},900);
}
function jvMove(x,y,ms){show();animTo(x,y,ms)}
function jvClick(x,y,ms,kind){
  show();animTo(x,y,ms);
  setTimeout(function(){
    pressed=true;paint();ripple(x,y);tag(x,y,kind);
    if(kind==='double')setTimeout(function(){ripple(x,y)},160);
    setTimeout(function(){pressed=false;paint()},120);
  },ms);
}
function jvDrag(x1,y1,x2,y2,startMs,ms){
  show();animTo(x1,y1,startMs);
  setTimeout(function(){
    dragging=true;lastDraw={x:cur.x,y:cur.y};pressed=true;paint();
    animTo(x2,y2,ms);
    setTimeout(function(){pressed=false;dragging=false;ctx.clearRect(0,0,cv.width,cv.height);paint()},ms+150);
  },startMs);
}
function jvHide(){c.style.opacity='0';dragging=false;pressed=false;ctx.clearRect(0,0,cv.width,cv.height)}
</script></body></html>`

export class CursorOverlay {
  private entry: { win: BrowserWindow; display: Electron.Display; ready: Promise<void> } | null = null
  private hideTimer: NodeJS.Timeout | null = null
  /** last DIP position, per display id - used to pick a travel time */
  private last: { displayId: number; x: number; y: number } | null = null

  private ensure(display: Electron.Display) {
    const old = this.entry
    if (old && !old.win.isDestroyed() && old.display.id === display.id) return old
    if (old && !old.win.isDestroyed()) old.win.destroy()
    this.last = null
    const b = display.bounds
    const win = new BrowserWindow({
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      transparent: true,
      frame: false,
      resizable: false,
      movable: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      alwaysOnTop: true,
      fullscreenable: false,
      webPreferences: { backgroundThrottling: false }
    })
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setIgnoreMouseEvents(true, { forward: false })
    win.setFocusable(false)
    const ready = new Promise<void>((r) => win.webContents.once('did-finish-load', () => r()))
    void win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(CURSOR_PAGE))
    const e = { win, display, ready }
    this.entry = e
    return e
  }

  private async show(x: number, y: number): Promise<{ win: BrowserWindow; lx: number; ly: number; ms: number; displayId: number }> {
    const dip = typeof (screen as any).screenToDipPoint === 'function' ? (screen as any).screenToDipPoint({ x, y }) : { x, y }
    const d = screen.getDisplayMatching({ x: Math.round(dip.x), y: Math.round(dip.y), width: 1, height: 1 })
    const e = this.ensure(d)
    await e.ready
    if (!e.win.isVisible()) e.win.showInactive()
    const lx = Math.round(dip.x - d.bounds.x)
    const ly = Math.round(dip.y - d.bounds.y)
    let ms = 140
    if (this.last && this.last.displayId === d.id) {
      const dist = Math.hypot(lx - this.last.x, ly - this.last.y)
      ms = Math.min(300, Math.max(90, Math.round(dist * 0.3)))
    }
    this.last = { displayId: d.id, x: lx, y: ly }
    this.armHide(ms + 2200)
    return { win: e.win, lx, ly, ms, displayId: d.id }
  }

  private armHide(ms: number) {
    if (this.hideTimer) clearTimeout(this.hideTimer)
    this.hideTimer = setTimeout(() => {
      const e = this.entry
      if (!e || e.win.isDestroyed()) return
      e.win.webContents.executeJavaScript('jvHide()').catch(() => {})
      setTimeout(() => {
        if (e && !e.win.isDestroyed()) e.win.hide()
      }, 400)
    }, ms)
  }

  /** Glide Jarvis's pointer to x,y, press it and ripple. Resolves when the pointer has arrived. */
  async point(x: number, y: number, kind = 'click'): Promise<void> {
    try {
      const s = await this.show(x, y)
      if (s.win.isDestroyed()) return
      if (kind === 'hover') await s.win.webContents.executeJavaScript(`jvMove(${s.lx},${s.ly},${s.ms})`)
      else await s.win.webContents.executeJavaScript(`jvClick(${s.lx},${s.ly},${s.ms},${JSON.stringify(kind)})`)
      await new Promise((r) => setTimeout(r, s.ms))
      this.armHide(kind === 'hover' ? 1200 : 2000)
    } catch {}
  }

  /** Glide to the start point, hold the button and drag to the end. Resolves when the drag is drawn. */
  async drag(x1: number, y1: number, x2: number, y2: number, ms = 320): Promise<void> {
    try {
      const s = await this.show(x1, y1)
      const dip = typeof (screen as any).screenToDipPoint === 'function' ? (screen as any).screenToDipPoint({ x: x2, y: y2 }) : { x: x2, y: y2 }
      const d = s.win.getBounds()
      const ex = Math.round(dip.x - d.x)
      const ey = Math.round(dip.y - d.y)
      const startMs = Math.min(200, s.ms)
      if (s.win.isDestroyed()) return
      await s.win.webContents.executeJavaScript(`jvDrag(${s.lx},${s.ly},${ex},${ey},${startMs},${ms})`)
      await new Promise((r) => setTimeout(r, startMs + ms + 200))
      this.last = { displayId: s.displayId, x: ex, y: ey }
      this.armHide(1600)
    } catch {}
  }

  dispose() {
    if (this.hideTimer) clearTimeout(this.hideTimer)
    if (this.entry && !this.entry.win.isDestroyed()) this.entry.win.destroy()
    this.entry = null
    this.last = null
  }
}
