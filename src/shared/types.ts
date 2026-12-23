export type Lang = 'ru' | 'en'
export type AssistantState = 'idle' | 'wake' | 'listening' | 'transcribing' | 'thinking' | 'speaking' | 'error'

/** Personality of the assistant: how it talks, jokes and takes the initiative. */
export interface CharacterSettings {
  /** how Jarvis calls the owner (empty = "сэр" / "sir") */
  ownerName: string
  /** sir = «сэр», name = by ownerName, none = no form of address */
  address: 'sir' | 'name' | 'none'
  style: 'butler' | 'friendly' | 'brief' | 'playful'
  /** 0 = none, 1 = light (default), 2 = more */
  humor: number
  /** offer the next step by itself */
  initiative: boolean
  /** greeting spoken when a conversation starts (empty = the built-in lines) */
  greeting: string
}

/** A saved document from the Editor page. */
export interface NoteDoc {
  id: string
  title: string
  content: string
  createdAt: number
  updatedAt: number
}

/** A calendar entry (also used for spoken reminders). */
export interface CalendarEvent {
  id: string
  title: string
  /** YYYY-MM-DD */
  date: string
  /** HH:MM (empty = all-day) */
  time: string
  note: string
  remind: boolean
  done: boolean
  createdAt: number
}

/** One photo in the appearance gallery: its own accent colour and dimming live here. */
export interface BackgroundEntry {
  file: string
  name: string
  /** accent colour applied while this photo is active */
  accent: string
  /** 0..0.8 darkening over the photo so text stays readable */
  dim: number
  /** shipped with the app (removed from the gallery, not from disk) */
  builtin?: boolean
}

/** A repeated request offered back as a one-click chip. */
export interface HabitSuggestion {
  text: string
  count: number
}

export interface VoiceIdState {
  /** a speaker embedding model is installed and the profile exists */
  enrolled: boolean
  name: string
  /** short public id of the voiceprint */
  id: string
  /** enrolled phrase count */
  samples: number
  /** model asset installed */
  model: boolean
  /** currently recording enrolment phrases */
  enrolling: boolean
  /** phrases collected so far in this enrolment */
  progress: number
  /** phrases needed */
  needed: number
  gate: Settings['ownerGate']
}

export interface Settings {
  apiKey: string
  model: string // "providerID/modelID"
  wakePhrases: string[] // extra wake aliases, lowercase
  wakeEnabled: boolean
  wakeSensitivity: number // 0..1, fuzzy threshold strictness
  interfaceLang: Lang | 'auto'
  micDeviceId: string
  sttModel: 'parakeet-en' | 'whisper-base' | 'whisper-small' | 'whisper-turbo'
  sttLanguage: 'auto' | Lang
  voiceEnabled: boolean
  voiceRu: string
  voiceEn: string
  voiceSpeed: number
  voiceVolume: number
  voiceFx: boolean
  hotkey: string
  accent: string
  theme: 'dark' | 'light' | 'system'
  autoStart: boolean
  startMinimized: boolean
  permissionMode: 'ask' | 'safe-auto' | 'full-auto'
  showSubtitles: boolean
  hudCorner: 'br' | 'bl' | 'tr' | 'tl'
  cwd: string
  followupSeconds: number
  autoNewThreadMinutes: number
  /** unload the agent server after this many idle minutes (0 = keep it running) */
  agentIdleMinutes: number
  /** free opencode models that hit their usage limit → when they are usable again (ms epoch) */
  freeBlocked: Record<string, number>
  /** ask = tell me and let me download, auto = download in the background, off = never check */
  autoUpdate: 'ask' | 'auto' | 'off'
  /** GitHub repository the updates come from, "owner/repo" */
  updateRepo: string
  visionModel: string
  cloneOffered: boolean
  /** where the Jarvis voice comes from: the free shared server, your own Fish Audio key, or local engines (Piper / clone) */
  voiceMode: 'server' | 'custom' | 'local'
  ttsServerUrl: string
  /** anonymous id of this installation (free voice server rate limits) */
  installId: string
  voiceModeSet: boolean
  fishApiKey: string
  fishModel: string
  fishVoiceRu: string
  fishVoiceEn: string
  customProvider: { enabled: boolean; name: string; baseURL: string; apiKey: string; models: string }
  /** MCP connectors (Gmail, Calendar, GitHub, Notion, …): extra tools for the agent */
  connectors: ConnectorConfig[]
  fishOffered: boolean
  cloneIdleMinutes: number
  sttV2: boolean
  wakeAck: 'always' | 'wake-only' | 'off'
  customSystemPrompt: string
  wakeSound: boolean
  setupDone: boolean
  /** personality: tone, humour, form of address */
  character: CharacterSettings
  /** who may command Jarvis: off = anyone, warn = say it is not the owner, ignore = strangers get no actions */
  ownerGate: 'off' | 'warn' | 'ignore'
  /** hide the main window into the tray (voice-only use) */
  ghostMode: boolean
  /** colour of the spoken voice: calm/warm/energetic adjusts speed and expressiveness */
  voiceTone: 'neutral' | 'warm' | 'energetic' | 'calm'
  /** appearance gallery: photos with their own accent colour and dimming */
  backgrounds: BackgroundEntry[]
  /** file name of the active photo ('' = none) */
  activeBackground: string
  /** shipped photos the user deleted from the gallery; they are not copied back on the next start */
  removedBackgrounds: string[]
  /** HUD orb size in px (collapsed mode) */
  hudOrbSize: number
  /** hide the HUD orb entirely (subtitles stay) */
  hudOrbHidden: boolean
}

/** The one GitHub repository Jarvis updates from; the UI only shows it, it cannot be edited. */
export const UPDATE_REPO = 'k1run9/jarvis'

export const DEFAULT_SETTINGS: Settings = {
  apiKey: '',
  model: 'opencode/deepseek-v4.1-flash-free',
  wakePhrases: ['джарвис', 'jarvis'],
  wakeEnabled: true,
  wakeSensitivity: 0.6,
  interfaceLang: 'auto',
  micDeviceId: 'default',
  sttModel: 'parakeet-en',
  sttLanguage: 'auto',
  voiceEnabled: true,
  voiceRu: 'fish:ru',
  voiceEn: 'fish:en',
  voiceSpeed: 1,
  voiceVolume: 0.9,
  voiceFx: true,
  hotkey: 'Control+Alt+J',
  accent: '#38d6ff',
  theme: 'dark',
  autoStart: false,
  startMinimized: false,
  permissionMode: 'safe-auto',
  showSubtitles: true,
  hudCorner: 'br',
  cwd: '',
  followupSeconds: 7,
  autoNewThreadMinutes: 45,
  agentIdleMinutes: 10,
  freeBlocked: {},
  autoUpdate: 'ask',
  updateRepo: UPDATE_REPO,
  visionModel: 'auto',
  cloneOffered: false,
  voiceMode: 'server',
  ttsServerUrl: 'https://jarvis-tts-jade.vercel.app',
  installId: '',
  voiceModeSet: false,
  fishApiKey: '',
  fishModel: 's2.1-pro-free',
  // public Jarvis voice ids on Fish Audio (not secrets) — shipped as defaults
  fishVoiceRu: '680d74fbef69419f87cfc70f092a1451',
  fishVoiceEn: '14129c3e320149449d6bada6862f7338',
  customProvider: { enabled: false, name: 'Custom', baseURL: '', apiKey: '', models: '' },
  connectors: [],
  fishOffered: false,
  cloneIdleMinutes: 10,
  sttV2: false,
  wakeAck: 'always',
  customSystemPrompt: '',
  wakeSound: true,
  setupDone: false,
  character: { ownerName: '', address: 'sir', style: 'butler', humor: 1, initiative: true, greeting: '' },
  ownerGate: 'off',
  ghostMode: false,
  voiceTone: 'neutral',
  backgrounds: [],
  activeBackground: '',
  removedBackgrounds: [],
  hudOrbSize: 150,
  hudOrbHidden: false
}

export interface Thread {
  id: string
  sessionId: string
  title: string
  createdAt: number
  updatedAt: number
}

export interface ThreadState {
  threads: Thread[]
  currentId: string
}

export interface UpdateState {
  status: 'idle' | 'checking' | 'uptodate' | 'available' | 'downloading' | 'downloaded' | 'error' | 'unsupported'
  current: string
  version?: string
  notes?: string
  percent?: number
  bytesPerSecond?: number
  checkedAt?: number
  error?: string
}

export interface ConnectorConfig {
  /** lower-case id, also the prefix of the tool names the agent sees (gmail_search…) */
  id: string
  name: string
  preset?: string
  type: 'remote' | 'local'
  url?: string
  /** local servers: command line (quotes allowed) */
  command?: string
  headers: Record<string, string>
  env: Record<string, string>
  oauth?: { clientId?: string; clientSecret?: string; scope?: string }
  /** remote server authenticates with a key in `headers`, never try OAuth */
  noOAuth?: boolean
  enabled: boolean
}

export interface ConnectorStatus {
  status: 'connected' | 'disabled' | 'failed' | 'needs_auth' | 'needs_client_registration' | 'unknown'
  error?: string
}

export interface ProviderInfo {
  id: string
  name: string
  env: string[]
  connected: boolean
  models: number
}

export interface ModelInfo {
  id: string // providerID/modelID
  name: string
  free: boolean
  vision: boolean
  provider: string
}

export interface ToolEvent {
  id: string
  tool: string
  title?: string
  status: 'pending' | 'running' | 'completed' | 'error'
  input?: unknown
  output?: string
  startedAt?: number
  ms?: number
}

export type ChatItem =
  | { id: string; kind: 'user'; text: string; at: number; via: 'voice' | 'text' }
  | { id: string; kind: 'assistant'; text: string; at: number; done: boolean }
  | { id: string; kind: 'tool'; tool: ToolEvent; at: number }
  | { id: string; kind: 'say'; text: string; at: number }
  | { id: string; kind: 'thinking'; text: string; at: number; done: boolean; ms?: number }
  | { id: string; kind: 'system'; text: string; at: number }

export interface PermissionRequest {
  id: string
  kind: 'permission' | 'question'
  title: string
  detail?: string
  options?: string[]
  multiple?: boolean
  hint?: string
}

export interface Routine {
  id: string
  name: string
  phrases: string[]
  steps: RoutineStep[]
  createdAt: number
  updatedAt: number
}

/** `after`: pause in ms after the step (input delay) */
export type RoutineStep = (
  | { type: 'say'; text: string }
  | { type: 'open'; target: string } // app / url / file
  | { type: 'run'; command: string } // powershell command
  | { type: 'keys'; keys: string; scan?: boolean } // e.g. "ctrl+shift+t", "ctrl+a delete"
  | { type: 'type'; text: string; charDelay?: number }
  | { type: 'wait'; ms: number }
  | { type: 'click'; text?: string; x?: number; y?: number; button?: 'left' | 'right' | 'middle'; count?: number } // visible text or screen point
  | { type: 'move'; x: number; y: number }
  | { type: 'scroll'; direction: 'up' | 'down' | 'left' | 'right'; amount: number; x?: number; y?: number }
  | { type: 'hold'; keys: string; ms: number; scan?: boolean }
  | { type: 'focus'; target: string } // window title / app name
  | { type: 'agent'; prompt: string } // free-form task handled by the agent
) & { after?: number }

export interface MemoryItem {
  id: string
  text: string
  tags: string[]
  createdAt: number
  pinned: boolean
}

export interface HighlightTarget {
  x: number
  y: number
  w: number
  h: number
  label?: string
  shape?: 'box' | 'circle' | 'arrow' | 'underline'
}

export interface ModelAsset {
  id: string
  name: string
  kind: 'vad' | 'wake' | 'stt' | 'tts' | 'speaker'
  sizeMB: number
  required: boolean
  installed: boolean
  note?: string
}

export interface SetupProgress {
  id: string
  phase: 'downloading' | 'extracting' | 'done' | 'error'
  received: number
  total: number
  error?: string
}

export interface AppStatus {
  state: AssistantState
  opencode: 'starting' | 'ready' | 'error' | 'stopped' | 'sleeping'
  speech: 'loading' | 'ready' | 'error' | 'missing-models'
  tts: 'ready' | 'missing-voice' | 'error'
  listeningForWake: boolean
  message?: string
  activity?: string
  /** the last steps of the running task (newest last) and when the task started */
  steps?: { id: string; label: string; status: 'run' | 'done' | 'fail'; ms?: number }[]
  turnStartedAt?: number
  controlling?: boolean
  clone?: 'off' | 'starting' | 'ready' | 'error'
}

export const IPC = {
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  settingsChanged: 'settings:changed',
  status: 'status',
  chat: 'chat:item',
  chatReset: 'chat:reset',
  threads: 'threads:list',
  threadNew: 'threads:new',
  threadSwitch: 'threads:switch',
  threadDelete: 'threads:delete',
  threadRename: 'threads:rename',
  threadsChanged: 'threads:changed',
  chatHistory: 'chat:history',
  sendText: 'chat:send',
  abort: 'chat:abort',
  models: 'models:list',
  modelAssets: 'assets:list',
  modelDownload: 'assets:download',
  modelProgress: 'assets:progress',
  permission: 'permission:request',
  permissionReply: 'permission:reply',
  permissionClose: 'permission:close',
  audioChunk: 'audio:chunk',
  micLevel: 'audio:level',
  transcript: 'stt:transcript',
  ttsPlay: 'tts:play',
  ttsStop: 'tts:stop',
  ttsEnded: 'tts:ended',
  ttsLevel: 'tts:level',
  routines: 'routines:list',
  routinesSave: 'routines:save',
  routinesDelete: 'routines:delete',
  routinesRun: 'routines:run',
  routinesChanged: 'routines:changed',
  memory: 'memory:list',
  memoryAdd: 'memory:add',
  memoryDelete: 'memory:delete',
  memoryPin: 'memory:pin',
  memoryChanged: 'memory:changed',
  highlight: 'overlay:highlight',
  highlightClear: 'overlay:clear',
  toggleListen: 'listen:toggle',
  window: 'window:action',
  openPath: 'shell:openPath',
  captureForUi: 'ui:capture',
  subtitle: 'hud:subtitle',
  voiceId: 'voiceid:state',
  voiceIdEnroll: 'voiceid:enroll',
  voiceIdCancel: 'voiceid:cancel',
  voiceIdReset: 'voiceid:reset',
  voiceIdRename: 'voiceid:rename',
  voiceIdProgress: 'voiceid:progress',
  voiceIdChanged: 'voiceid:changed',
  calendar: 'calendar:list',
  calendarSave: 'calendar:save',
  calendarDelete: 'calendar:delete',
  calendarChanged: 'calendar:changed',
  notes: 'notes:list',
  notesSave: 'notes:save',
  notesDelete: 'notes:delete',
  notesExport: 'notes:export',
  notesChanged: 'notes:changed',
  sysStats: 'system:stats',
  backgroundsList: 'bg:list',
  backgroundsRead: 'bg:read',
  backgroundsPick: 'bg:pick',
  backgroundsRemove: 'bg:remove',
  habitsList: 'habits:list',
  habitsDismiss: 'habits:dismiss'
} as const
