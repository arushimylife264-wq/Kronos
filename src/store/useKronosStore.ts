import { create } from 'zustand';
import { PROVIDER_PRESETS } from '../lib/ai';
import type { CloudSyncPayload } from '../lib/supabase';
import type {
  AiStatus,
  ApiConfig,
  ApiProvider,
  AuthUser,
  ChatMessage,
  ChatSession,
  CloudSyncStatus,
  DeviceToggles,
  MemoryItem,
  PreviewPayload,
  SettingsTab,
  StageMode
} from '../types/kronos';

const STATE_STORAGE_KEY = 'kronos_os_state';
const KEY_VAULT_STORAGE_KEY = 'kronos_os_local_key_vault';

interface PersistedState {
  sessions: ChatSession[];
  activeSessionId: string;
  memories: MemoryItem[];
  provider: ApiProvider;
  providerModels: Record<ApiProvider, string>;
  voiceEnabled: boolean;
  webSearchEnabled: boolean;
  deviceToggles: DeviceToggles;
  stageMode: StageMode;
}

function createEmptySession(): ChatSession {
  const now = Date.now();
  return {
    id: `sess_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Session',
    createdAt: now,
    updatedAt: now,
    messages: []
  };
}

function loadLocalKeyVault(): Record<ApiProvider, string> {
  try {
    const raw = localStorage.getItem(KEY_VAULT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<ApiProvider, string>>;
      return {
        openrouter: parsed.openrouter || '',
        gemini: parsed.gemini || '',
        groq: parsed.groq || ''
      };
    }
  } catch {
    // ignore storage parse error
  }
  return { openrouter: '', gemini: '', groq: '' };
}

function saveLocalKeyVault(vault: Record<ApiProvider, string>): void {
  try {
    localStorage.setItem(KEY_VAULT_STORAGE_KEY, JSON.stringify(vault));
  } catch {
    // ignore quota error
  }
}

function loadPersistedState(): PersistedState {
  const fallbackSession = createEmptySession();
  const defaults: PersistedState = {
    sessions: [fallbackSession],
    activeSessionId: fallbackSession.id,
    memories: [],
    provider: 'openrouter',
    providerModels: {
      openrouter: PROVIDER_PRESETS.openrouter.defaultModel,
      gemini: PROVIDER_PRESETS.gemini.defaultModel,
      groq: PROVIDER_PRESETS.groq.defaultModel
    },
    voiceEnabled: false,
    webSearchEnabled: false,
    deviceToggles: {
      youtube: true,
      whatsapp: true,
      instagram: true,
      spotify: true
    },
    stageMode: 'split'
  };

  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const sessions =
      Array.isArray(parsed.sessions) && parsed.sessions.length > 0
        ? parsed.sessions
        : defaults.sessions;
    const activeSessionId =
      parsed.activeSessionId && sessions.some((s) => s.id === parsed.activeSessionId)
        ? parsed.activeSessionId
        : sessions[0].id;

    return {
      sessions,
      activeSessionId,
      memories: Array.isArray(parsed.memories) ? parsed.memories : [],
      provider: parsed.provider || defaults.provider,
      providerModels: {
        ...defaults.providerModels,
        ...(parsed.providerModels || {})
      },
      voiceEnabled: Boolean(parsed.voiceEnabled),
      webSearchEnabled: Boolean(parsed.webSearchEnabled),
      deviceToggles: {
        ...defaults.deviceToggles,
        ...(parsed.deviceToggles || {})
      },
      stageMode: parsed.stageMode || 'split'
    };
  } catch {
    return defaults;
  }
}

function persistAppState(state: KronosStore): void {
  const toSave: PersistedState = {
    sessions: state.sessions,
    activeSessionId: state.activeSessionId,
    memories: state.memories,
    provider: state.apiConfig.provider,
    providerModels: state.providerModels,
    voiceEnabled: state.voiceEnabled,
    webSearchEnabled: state.webSearchEnabled,
    deviceToggles: state.deviceToggles,
    stageMode: state.stageMode
  };
  try {
    localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // ignore storage quota errors
  }
}

export interface KronosStore {
  // Sessions
  sessions: ChatSession[];
  activeSessionId: string;
  createSession: () => string;
  setActiveSession: (id: string) => void;
  deleteSession: (id: string) => void;
  appendMessage: (sessionId: string, message: ChatMessage) => void;
  updateMessage: (
    sessionId: string,
    messageId: string,
    patch: Partial<ChatMessage>
  ) => void;

  // Memory Vault
  memories: MemoryItem[];
  addMemory: (text: string) => void;
  removeMemory: (id: string) => void;
  clearMemories: () => void;

  // API & Local Key Vault (Zero-Leak)
  apiConfig: ApiConfig;
  providerKeys: Record<ApiProvider, string>;
  providerModels: Record<ApiProvider, string>;
  setProvider: (provider: ApiProvider) => void;
  setModel: (model: string) => void;
  setApiKey: (apiKey: string) => void;

  // Voice & Search
  voiceEnabled: boolean;
  setVoiceEnabled: (enabled: boolean) => void;
  toggleVoice: () => void;
  webSearchEnabled: boolean;
  toggleWebSearch: () => void;

  // Quick Actions (Device Hub)
  deviceToggles: DeviceToggles;
  toggleDeviceApp: (app: keyof DeviceToggles) => void;

  // Stage & Runtime AI Status
  stageMode: StageMode;
  setStageMode: (mode: StageMode) => void;
  cycleStageMode: () => void;
  aiStatus: AiStatus;
  setAiStatus: (status: AiStatus) => void;
  voiceEnergy: number;
  setVoiceEnergy: (energy: number) => void;
  isKeyboardOpen: boolean;
  setKeyboardOpen: (open: boolean) => void;
  isScrolling: boolean;
  setScrolling: (scrolling: boolean) => void;

  // Auth & Cloud Sync
  authUser: AuthUser | null;
  setAuthUser: (user: AuthUser | null) => void;
  cloudSyncStatus: CloudSyncStatus;
  setCloudSyncStatus: (status: CloudSyncStatus) => void;
  lastSyncedAt: number | null;
  setLastSyncedAt: (ts: number | null) => void;
  hydrateFromCloud: (payload: CloudSyncPayload) => void;
  getCloudSnapshot: () => CloudSyncPayload;

  // Modals & Drawers
  isSidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  isSettingsOpen: boolean;
  settingsTab: SettingsTab;
  openSettings: (tab?: SettingsTab) => void;
  closeSettings: () => void;
  isAuthOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  previewPayload: PreviewPayload | null;
  setPreviewPayload: (payload: PreviewPayload | null) => void;
}

const initialPersisted = loadPersistedState();
const initialKeys = loadLocalKeyVault();

export const useKronosStore = create<KronosStore>((set, get) => ({
  sessions: initialPersisted.sessions,
  activeSessionId: initialPersisted.activeSessionId,

  createSession: () => {
    const newSession = createEmptySession();
    set((state) => ({
      sessions: [newSession, ...state.sessions],
      activeSessionId: newSession.id
    }));
    persistAppState(get());
    return newSession.id;
  },

  setActiveSession: (id) => {
    set({ activeSessionId: id });
    persistAppState(get());
  },

  deleteSession: (id) => {
    set((state) => {
      const remaining = state.sessions.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptySession();
        return { sessions: [fresh], activeSessionId: fresh.id };
      }
      const nextActive =
        state.activeSessionId === id ? remaining[0].id : state.activeSessionId;
      return { sessions: remaining, activeSessionId: nextActive };
    });
    persistAppState(get());
  },

  appendMessage: (sessionId, message) => {
    set((state) => ({
      sessions: state.sessions.map((session) => {
        if (session.id !== sessionId) return session;
        const nextMessages = [...session.messages, message];
        // Auto-title session from the first user prompt
        let nextTitle = session.title;
        if (
          message.role === 'user' &&
          session.messages.length === 0 &&
          message.content.trim()
        ) {
          const clean = message.content.replace(/\s+/g, ' ').trim();
          nextTitle = clean.length > 38 ? `${clean.slice(0, 38)}…` : clean;
        }
        return {
          ...session,
          title: nextTitle,
          updatedAt: Date.now(),
          messages: nextMessages
        };
      })
    }));
    persistAppState(get());
  },

  updateMessage: (sessionId, messageId, patch) => {
    set((state) => ({
      sessions: state.sessions.map((session) => {
        if (session.id !== sessionId) return session;
        return {
          ...session,
          updatedAt: Date.now(),
          messages: session.messages.map((msg) =>
            msg.id === messageId ? { ...msg, ...patch } : msg
          )
        };
      })
    }));
    persistAppState(get());
  },

  memories: initialPersisted.memories,

  addMemory: (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const item: MemoryItem = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed,
      createdAt: Date.now()
    };
    set((state) => ({ memories: [item, ...state.memories] }));
    persistAppState(get());
  },

  removeMemory: (id) => {
    set((state) => ({
      memories: state.memories.filter((m) => m.id !== id)
    }));
    persistAppState(get());
  },

  clearMemories: () => {
    set({ memories: [] });
    persistAppState(get());
  },

  providerKeys: initialKeys,
  providerModels: initialPersisted.providerModels,
  apiConfig: {
    provider: initialPersisted.provider,
    model: initialPersisted.providerModels[initialPersisted.provider],
    apiKey: initialKeys[initialPersisted.provider]
  },

  setProvider: (provider) => {
    const state = get();
    set({
      apiConfig: {
        provider,
        model: state.providerModels[provider] || PROVIDER_PRESETS[provider].defaultModel,
        apiKey: state.providerKeys[provider] || ''
      }
    });
    persistAppState(get());
  },

  setModel: (model) => {
    const state = get();
    const provider = state.apiConfig.provider;
    set({
      providerModels: { ...state.providerModels, [provider]: model },
      apiConfig: { ...state.apiConfig, model }
    });
    persistAppState(get());
  },

  setApiKey: (apiKey) => {
    const state = get();
    const provider = state.apiConfig.provider;
    const updatedVault = { ...state.providerKeys, [provider]: apiKey };
    saveLocalKeyVault(updatedVault);
    set({
      providerKeys: updatedVault,
      apiConfig: { ...state.apiConfig, apiKey }
    });
  },

  voiceEnabled: initialPersisted.voiceEnabled,
  setVoiceEnabled: (enabled) => {
    set({ voiceEnabled: enabled });
    persistAppState(get());
  },
  toggleVoice: () => {
    set((state) => ({ voiceEnabled: !state.voiceEnabled }));
    persistAppState(get());
  },

  webSearchEnabled: initialPersisted.webSearchEnabled,
  toggleWebSearch: () => {
    set((state) => ({ webSearchEnabled: !state.webSearchEnabled }));
    persistAppState(get());
  },

  deviceToggles: initialPersisted.deviceToggles,
  toggleDeviceApp: (app) => {
    set((state) => ({
      deviceToggles: {
        ...state.deviceToggles,
        [app]: !state.deviceToggles[app]
      }
    }));
    persistAppState(get());
  },

  stageMode: initialPersisted.stageMode,
  setStageMode: (mode) => {
    set({ stageMode: mode });
    persistAppState(get());
  },
  cycleStageMode: () => {
    const order: StageMode[] = ['split', 'full', 'pill'];
    const current = get().stageMode;
    const next = order[(order.indexOf(current) + 1) % order.length];
    set({ stageMode: next });
    persistAppState(get());
  },

  aiStatus: 'idle',
  setAiStatus: (aiStatus) => set({ aiStatus }),
  voiceEnergy: 0,
  setVoiceEnergy: (voiceEnergy) => set({ voiceEnergy }),
  isKeyboardOpen: false,
  setKeyboardOpen: (isKeyboardOpen) => set({ isKeyboardOpen }),
  isScrolling: false,
  setScrolling: (isScrolling) => set({ isScrolling }),

  authUser: null,
  setAuthUser: (authUser) =>
    set({
      authUser,
      cloudSyncStatus: authUser ? 'synced' : 'local'
    }),
  cloudSyncStatus: 'local',
  setCloudSyncStatus: (cloudSyncStatus) => set({ cloudSyncStatus }),
  lastSyncedAt: null,
  setLastSyncedAt: (lastSyncedAt) => set({ lastSyncedAt }),

  hydrateFromCloud: (payload) => {
    set((state) => {
      const mergedSessions =
        Array.isArray(payload.sessions) && payload.sessions.length > 0
          ? payload.sessions
          : state.sessions;
      const nextActive = mergedSessions.some((s) => s.id === state.activeSessionId)
        ? state.activeSessionId
        : mergedSessions[0].id;

      return {
        sessions: mergedSessions,
        activeSessionId: nextActive,
        memories: Array.isArray(payload.memories) ? payload.memories : state.memories,
        deviceToggles: payload.deviceToggles
          ? { ...state.deviceToggles, ...payload.deviceToggles }
          : state.deviceToggles,
        voiceEnabled:
          typeof payload.voiceEnabled === 'boolean'
            ? payload.voiceEnabled
            : state.voiceEnabled,
        webSearchEnabled:
          typeof payload.webSearchEnabled === 'boolean'
            ? payload.webSearchEnabled
            : state.webSearchEnabled,
        stageMode: payload.stageMode || state.stageMode,
        lastSyncedAt: Date.now(),
        cloudSyncStatus: 'synced'
      };
    });
    persistAppState(get());
  },

  getCloudSnapshot: () => {
    const s = get();
    return {
      sessions: s.sessions,
      memories: s.memories,
      deviceToggles: s.deviceToggles,
      voiceEnabled: s.voiceEnabled,
      webSearchEnabled: s.webSearchEnabled,
      stageMode: s.stageMode,
      apiConfig: {
        provider: s.apiConfig.provider,
        model: s.apiConfig.model,
        apiKey: ''
      },
      updatedAt: Date.now()
    };
  },

  isSidebarOpen: false,
  setSidebarOpen: (isSidebarOpen) => set({ isSidebarOpen }),

  isSettingsOpen: false,
  settingsTab: 'ai',
  openSettings: (tab = 'ai') => set({ isSettingsOpen: true, settingsTab: tab }),
  closeSettings: () => set({ isSettingsOpen: false }),

  isAuthOpen: false,
  setAuthOpen: (isAuthOpen) => set({ isAuthOpen }),

  previewPayload: null,
  setPreviewPayload: (previewPayload) => set({ previewPayload })
}));
