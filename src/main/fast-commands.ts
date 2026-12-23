/**
 * Instant commands that need no language model: volume, media keys, desktop. Matched on the normalised phrase, executed
 * with the native helper and answered with a short spoken confirmation — "louder" takes ~300 ms instead of an agent turn.
 */
export interface FastAction {
  kind: 'volume' | 'media' | 'desktop' | 'site'
  action: string
  level?: number
  step?: number
  url?: string
  say: [string, string] // [ru, en]
}

const N = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

// numbers spelled out in speech (the recogniser may write digits or words)
const WORDS_RU: Record<string, number> = { ноль: 0, десять: 10, двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90, сто: 100, пять: 5, пятнадцать: 15, двадцать5: 25 }
const WORDS_EN: Record<string, number> = { zero: 0, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, five: 5, fifteen: 15 }

function level(s: string): number | null {
  const d = s.match(/\b(\d{1,3})\b/)
  if (d) return Math.min(100, Number(d[1]))
  for (const w of s.split(' ')) {
    if (w in WORDS_RU) return WORDS_RU[w]
    if (w in WORDS_EN) return WORDS_EN[w]
  }
  return null
}

export function matchFast(raw: string): FastAction | null {
  const t = N(raw)
  if (!t || t.length > 60) return null
  const strip = t.replace(/^(джарвис |jarvis |пожалуйста |please |сделай |make it |can you |could you |ты можешь |можешь )+/, '').replace(/ (пожалуйста|please|сэр|sir)$/, '')

  // ---- absolute volume: "громкость 40", "volume to 40 percent", "сделай звук на тридцать процентов"
  if (/^(громкость|звук|volume|set volume)( на| до| to| at)? /.test(strip) || /^(поставь|установи|set) (громкость|звук|volume)( на| до| to)? /.test(strip)) {
    const l = level(strip)
    if (l !== null) return { kind: 'volume', action: 'set', level: l, say: [`Громкость ${l} процентов, сэр.`, `Volume at ${l} percent, sir.`] }
  }
  if (/^(выключи звук|отключи звук|без звука|заглуши( звук)?|mute( the)?( sound| volume)?|silence)$/.test(strip)) return { kind: 'volume', action: 'mute', say: ['Звук выключен.', 'Muted.'] }
  if (/^(включи звук|верни звук|unmute( the)?( sound| volume)?)$/.test(strip)) return { kind: 'volume', action: 'unmute', say: ['Звук включён.', 'Sound is back on.'] }
  if (/^(погромче|громче|прибавь( звук| громкость)?|добавь( звук| громкость)?|увеличь( громкость| звук)?|louder|volume up|turn (it |the volume |the sound )?up|increase( the)? volume|raise( the)? volume)$/.test(strip)) return { kind: 'volume', action: 'up', step: 10, say: ['Громче.', 'Louder.'] }
  if (/^(потише|тише|убавь( звук| громкость)?|уменьши( громкость| звук)?|quieter|softer|volume down|turn (it |the volume |the sound )?down|decrease( the)? volume|lower( the)? volume)$/.test(strip)) return { kind: 'volume', action: 'down', step: 10, say: ['Тише.', 'Quieter.'] }
  if (/^(намного |сильно )?(громче|тише)$/.test(strip)) return { kind: 'volume', action: strip.endsWith('громче') ? 'up' : 'down', step: 25, say: ['Сделано.', 'Done.'] }

  // ---- media keys
  if (/^(пауза|поставь на паузу|останови музыку|останови( воспроизведение)?|pause( the)?( music| song| video| track)?|stop( the)? music)$/.test(strip)) return { kind: 'media', action: 'play_pause', say: ['Пауза.', 'Paused.'] }
  if (/^(продолжи|продолжай( играть)?|сними с паузы|resume( the)?( music| playback)?|unpause|play)$/.test(strip)) return { kind: 'media', action: 'play_pause', say: ['Продолжаю.', 'Resuming.'] }
  if (/^(следующий( трек| песня| клип)?|дальше|следующая( песня)?|переключи( трек)?|next( track| song)?|skip( this)?( track| song)?)$/.test(strip)) return { kind: 'media', action: 'next', say: ['Следующий.', 'Next.'] }
  if (/^(предыдущий( трек| песня)?|назад|предыдущая( песня)?|previous( track| song)?|go back|last (track|song))$/.test(strip)) return { kind: 'media', action: 'previous', say: ['Предыдущий.', 'Previous.'] }

  // ---- desktop
  if (/^(сверни все( окна)?|покажи рабочий стол|убери все окна|show( the)? desktop|minimi[sz]e all( windows)?|hide all windows)$/.test(strip)) return { kind: 'desktop', action: 'show_desktop', say: ['Рабочий стол, сэр.', 'Desktop, sir.'] }
  if (/^(верни( все)? окна|разверни все( окна)?|restore( all)?( windows)?|bring back( my)? windows)$/.test(strip)) return { kind: 'desktop', action: 'restore_all', say: ['Окна возвращены.', 'Windows restored.'] }
  if (/^(заблокируй( компьютер| экран| пк)?|lock( the)?( computer| screen| pc)?)$/.test(strip)) return { kind: 'desktop', action: 'lock', say: ['Блокирую.', 'Locking.'] }

  // ---- sites: "открой ютуб" is instant; "поищи в ютубе котиков" opens the results page, not Google
  const site = matchSite(strip)
  if (site) return site
  return null
}

interface Site {
  name: string
  home: string
  search?: string
}

const SITES: Record<string, Site> = {
  youtube: { name: 'YouTube', home: 'https://www.youtube.com', search: 'https://www.youtube.com/results?search_query=' },
  twitch: { name: 'Twitch', home: 'https://www.twitch.tv', search: 'https://www.twitch.tv/search?term=' },
  netflix: { name: 'Netflix', home: 'https://www.netflix.com' },
  spotify: { name: 'Spotify', home: 'https://open.spotify.com' },
  kinopoisk: { name: 'Кинопоиск', home: 'https://www.kinopoisk.ru' },
  soundcloud: { name: 'SoundCloud', home: 'https://soundcloud.com' },
  rutube: { name: 'RuTube', home: 'https://rutube.ru' },
  vk: { name: 'VK', home: 'https://vk.com' },
  github: { name: 'GitHub', home: 'https://github.com', search: 'https://github.com/search?q=' },
  google: { name: 'Google', home: 'https://www.google.com', search: 'https://www.google.com/search?q=' }
}

const SITE_ALIASES: Record<string, string> = {
  'ютуб': 'youtube', 'ютюб': 'youtube', 'youtube': 'youtube',
  'твич': 'twitch', 'twitch': 'twitch',
  'нетфликс': 'netflix', 'netflix': 'netflix',
  'спотифай': 'spotify', 'spotify': 'spotify',
  'кинопоиск': 'kinopoisk', 'kinopoisk': 'kinopoisk',
  'саундклауд': 'soundcloud', 'soundcloud': 'soundcloud',
  'рутуб': 'rutube', 'rutube': 'rutube',
  'вк': 'vk', 'вконтакте': 'vk', 'vk': 'vk',
  'гитхаб': 'github', 'github': 'github',
  'гугл': 'google', 'google': 'google'
}

function matchSite(s: string): FastAction | null {
  const open = s.match(/^(?:открой|открывай|запусти|включи|open|launch|go to) (?:сайт |приложение )?([\p{L}]+)$/u)
  if (open && SITE_ALIASES[open[1]]) {
    const site = SITES[SITE_ALIASES[open[1]]]
    return { kind: 'site', action: 'open', url: site.home, say: [`Открываю ${site.name}.`, `Opening ${site.name}.`] }
  }
  const search = s.match(/^(?:поищи|найди|ищи|search(?: for)?) (?:в|на|in|on) ([\p{L}]+) (.+)$/u)
  if (search && SITE_ALIASES[search[1]] && SITES[SITE_ALIASES[search[1]]].search) {
    const site = SITES[SITE_ALIASES[search[1]]]
    return { kind: 'site', action: 'search', url: site.search + encodeURIComponent(search[2]), say: [`Ищу на ${site.name}.`, `Searching ${site.name}.`] }
  }
  return null
}

// ------------------------------------------------------------------ app launching
// "открой дискорд" should not cost a model round trip: the name is resolved against the Start-menu list and the
// native helper launches it directly. Anything uncertain still goes to the agent, which can look at the screen.
export interface AppLaunch {
  name: string
  /** a path, URL, file or AUMID: the native helper can open it without the Start-menu list */
  explicit: boolean
}

export function matchAppLaunch(raw: string): AppLaunch | null {
  const s = raw.trim()
  if (!s || s.length > 120) return null
  const m = s.match(/^(?:открой|открывай|запусти|включи|open|launch|start|run)\s+(?:(?:приложение|программу|app|application|program)\s+)?(.+)$/iu)
  if (!m) return null
  const name = m[1].trim().replace(/[.!?]+$/, '')
  if (!name) return null
  const explicit =
    /^[a-zA-Z]:\\|^\\\\|^https?:\/\/|^shell:|^ms-[a-z-]+:/i.test(name) ||
    /\.(exe|lnk|txt|pdf|docx?|xlsx?|pptx?|png|jpe?g|mp3|mp4|zip)$/i.test(name) ||
    name.includes('!')
  return { name, explicit }
}

/** looks like a bare domain: youtube.com, twitch.tv/foo */
export function looksLikeUrl(s: string): boolean {
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s.trim()) && !/\s/.test(s)
}

const A = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Russian / spoken names → the English name shown in the Start menu. */
const APP_ALIAS: Record<string, string[]> = {
  дискорд: ['discord'],
  телеграм: ['telegram'],
  телеграмм: ['telegram'],
  стим: ['steam'],
  спотифай: ['spotify'],
  хром: ['chrome'],
  'гугл хром': ['google chrome', 'chrome'],
  браузер: ['edge', 'chrome', 'firefox'],
  проводник: ['explorer', 'file explorer'],
  блокнот: ['notepad'],
  калькулятор: ['calculator'],
  терминал: ['terminal', 'windows terminal'],
  настройки: ['settings'],
  параметры: ['settings'],
  'диспетчер задач': ['task manager'],
  ворд: ['word'],
  эксель: ['excel'],
  паверпоинт: ['powerpoint'],
  фотошоп: ['photoshop'],
  обсидиан: ['obsidian'],
  опера: ['opera'],
  файрфокс: ['firefox'],
  эдж: ['edge'],
  зум: ['zoom'],
  ватсап: ['whatsapp'],
  'визуал студио код': ['visual studio code'],
  'визуал студио': ['visual studio']
}

/** Exact, prefix or alias match against the installed app names; null when unsure (the agent takes over). */
export function resolveApp(candidate: string, installed: string[]): string | null {
  const q = A(candidate)
  if (!q || !installed.length) return null
  const apps = installed.map((raw) => ({ raw, n: A(raw) }))
  const exact = apps.find((a) => a.n === q)
  if (exact) return exact.raw
  const prefix = apps.find((a) => a.n.startsWith(q) || q.startsWith(a.n))
  if (prefix) return prefix.raw
  for (const target of APP_ALIAS[q] ?? []) {
    const t = A(target)
    const hit = apps.find((a) => a.n === t) ?? apps.find((a) => a.n.startsWith(t)) ?? apps.find((a) => a.n.includes(t))
    if (hit) return hit.raw
  }
  const tokens = q.split(' ').filter((t) => t.length > 2)
  if (tokens.length > 1) {
    const all = apps.find((a) => tokens.every((t) => a.n.includes(t)))
    if (all) return all.raw
  }
  return null
}
