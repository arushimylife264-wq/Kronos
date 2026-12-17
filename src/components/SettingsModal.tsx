import React, { useState } from 'react';
import {
  X,
  Cpu,
  Database,
  Zap,
  Cloud,
  KeyRound,
  Eye,
  EyeOff,
  Volume2,
  Plus,
  Trash2,
  ShieldCheck,
  RefreshCw,
  DownloadCloud,
  LogIn,
  LogOut
} from 'lucide-react';
import { useKronosStore } from '../store/useKronosStore';
import { PROVIDER_PRESETS } from '../lib/ai';
import { speakKronos, stopKronosSpeech } from '../lib/voice';
import {
  isSupabaseConfigured,
  pullStateFromCloud,
  pushStateToCloud,
  signOutUser
} from '../lib/supabase';
import type { ApiProvider, DeviceToggles, SettingsTab } from '../types/kronos';

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
  { id: 'ai', label: 'AI & Voice', icon: <Cpu className="w-4 h-4" /> },
  { id: 'memory', label: 'Memory Vault', icon: <Database className="w-4 h-4" /> },
  { id: 'actions', label: 'Quick Actions', icon: <Zap className="w-4 h-4" /> },
  { id: 'account', label: 'Account & Sync', icon: <Cloud className="w-4 h-4" /> }
];

const QUICK_ACTION_APPS: Array<{
  key: keyof DeviceToggles;
  name: string;
  desc: string;
}> = [
  { key: 'youtube', name: 'YouTube', desc: 'Open or search videos via smart deep-links' },
  { key: 'whatsapp', name: 'WhatsApp', desc: 'Prepare messages and launch WhatsApp chats' },
  { key: 'instagram', name: 'Instagram', desc: 'Open profiles, tags, and Instagram feeds' },
  { key: 'spotify', name: 'Spotify', desc: 'Search tracks, artists, and playlists' }
];

export const SettingsModal: React.FC = () => {
  const {
    isSettingsOpen,
    settingsTab,
    openSettings,
    closeSettings,
    apiConfig,
    setProvider,
    setModel,
    setApiKey,
    voiceEnabled,
    setVoiceEnabled,
    setAiStatus,
    setVoiceEnergy,
    memories,
    addMemory,
    removeMemory,
    clearMemories,
    deviceToggles,
    toggleDeviceApp,
    authUser,
    setAuthUser,
    setAuthOpen,
    cloudSyncStatus,
    setCloudSyncStatus,
    lastSyncedAt,
    setLastSyncedAt,
    getCloudSnapshot,
    hydrateFromCloud
  } = useKronosStore();

  const [showKey, setShowKey] = useState(false);
  const [newMemory, setNewMemory] = useState('');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  if (!isSettingsOpen) return null;

  const activePreset = PROVIDER_PRESETS[apiConfig.provider];

  const handleTestVoice = () => {
    speakKronos(
      'KRONOS OS voice core online. Engineered by Pragyan Sharma. All neural systems are operational.',
      {
        onStart: () => setAiStatus('speaking'),
        onEnergy: (e) => setVoiceEnergy(e),
        onEnd: () => {
          setVoiceEnergy(0);
          setAiStatus('idle');
        }
      }
    );
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemory.trim()) return;
    addMemory(newMemory);
    setNewMemory('');
  };

  const handleManualPush = async () => {
    if (!authUser) return;
    setCloudSyncStatus('syncing');
    setSyncMessage(null);
    const res = await pushStateToCloud(authUser.id, getCloudSnapshot());
    if (res.ok) {
      setCloudSyncStatus('synced');
      setLastSyncedAt(Date.now());
      setSyncMessage('Synced to cloud securely (API keys stripped).');
    } else {
      setCloudSyncStatus('error');
      setSyncMessage(res.error || 'Cloud push failed.');
    }
  };

  const handleManualPull = async () => {
    if (!authUser) return;
    setCloudSyncStatus('syncing');
    setSyncMessage(null);
    const res = await pullStateFromCloud(authUser.id);
    if (res.data) {
      hydrateFromCloud(res.data);
      setSyncMessage('Restored sessions and Memory Vault from cloud.');
    } else {
      setCloudSyncStatus(res.error ? 'error' : 'synced');
      setSyncMessage(res.error || 'No cloud snapshot found for this account yet.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAuthUser(null);
    setSyncMessage('Signed out. Local Guest Mode active.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-2xl max-h-[88dvh] rounded-2xl bg-[#0b1120] border border-cyan-500/30 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold tracking-wider text-cyan-300">
              KRONOS CONTROL CENTER
            </h2>
            <p className="text-[11px] text-slate-400">
              Unified AI, Voice, Memory, Quick Actions & Cloud Sync
            </p>
          </div>
          <button
            type="button"
            onClick={closeSettings}
            aria-label="Close settings"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Tab Bar */}
        <div className="shrink-0 px-3 pt-2 border-b border-slate-800 flex items-center gap-1 overflow-x-auto">
          {TABS.map((tab) => {
            const active = settingsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => openSettings(tab.id)}
                className={`shrink-0 px-3 py-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
                  active
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* TAB 1: AI & VOICE */}
          {settingsTab === 'ai' && (
            <>
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">
                  AI Provider Preset
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['openrouter', 'gemini', 'groq'] as ApiProvider[]).map((prov) => {
                    const active = apiConfig.provider === prov;
                    return (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => setProvider(prov)}
                        className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {PROVIDER_PRESETS[prov].name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                    {activePreset.name} API Key
                  </label>
                  <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    Local Vault Only (Never Synced)
                  </span>
                </div>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiConfig.apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={activePreset.keyPlaceholder}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#060912] border border-slate-700 focus:border-cyan-400 text-xs font-mono text-slate-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-cyan-300"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                  Model ID
                </label>
                <input
                  type="text"
                  value={apiConfig.model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060912] border border-slate-700 focus:border-cyan-400 text-xs font-mono text-slate-100 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activePreset.suggestedModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModel(m)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-mono border transition-colors ${
                        apiConfig.model === m
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice Engine (100% Free Built-In Web Speech API Deep Male Voice) */}
              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-cyan-400" />
                      Auto-Speak Male Voice Engine
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Free Browser Web Speech API (deep male voice, pitch 0.85, rate 0.96)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (voiceEnabled) stopKronosSpeech();
                      setVoiceEnabled(!voiceEnabled);
                    }}
                    className={`w-12 h-6 rounded-full transition-colors p-0.5 ${
                      voiceEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        voiceEnabled ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleTestVoice}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 border border-cyan-500/35 text-cyan-200 hover:bg-cyan-500/25 flex items-center gap-2 transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Test Kronos Voice
                </button>
              </div>
            </>
          )}

          {/* TAB 2: MEMORY VAULT */}
          {settingsTab === 'memory' && (
            <div className="space-y-4">
              <form onSubmit={handleAddMemory} className="flex gap-2">
                <input
                  type="text"
                  value={newMemory}
                  onChange={(e) => setNewMemory(e.target.value)}
                  placeholder="Add a persistent fact (e.g., 'Prefer concise TypeScript answers')..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#060912] border border-slate-700 focus:border-emerald-400 text-xs text-slate-100 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/30 flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Save
                </button>
              </form>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Stored Memories ({memories.length})</span>
                {memories.length > 0 && (
                  <button
                    type="button"
                    onClick={clearMemories}
                    className="text-rose-400 hover:text-rose-300 text-xs"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {memories.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-slate-800 text-center text-xs text-slate-500">
                  Your Memory Vault is empty. Add facts here to personalize every KRONOS response.
                </div>
              ) : (
                <div className="space-y-2">
                  {memories.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-start justify-between gap-3"
                    >
                      <p className="text-xs text-slate-200 leading-relaxed">{item.text}</p>
                      <button
                        type="button"
                        onClick={() => removeMemory(item.id)}
                        aria-label="Delete memory"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: QUICK ACTIONS (DEVICE HUB) */}
          {settingsTab === 'actions' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Enable smart deep-link action cards triggered by explicit action commands (e.g., &quot;Play music on Spotify&quot;, &quot;Open YouTube&quot;).
              </p>
              {QUICK_ACTION_APPS.map((app) => {
                const enabled = deviceToggles[app.key];
                return (
                  <div
                    key={app.key}
                    className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-100">{app.name}</p>
                      <p className="text-xs text-slate-400">{app.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDeviceApp(app.key)}
                      className={`w-12 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                        enabled ? 'bg-cyan-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          enabled ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: ACCOUNT & CLOUD SYNC */}
          {settingsTab === 'account' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                {authUser ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {authUser.name}
                        </p>
                        <p className="text-xs text-slate-400 truncate">{authUser.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 flex items-center gap-1.5"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleManualPush}
                        disabled={cloudSyncStatus === 'syncing'}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/30 flex items-center gap-1.5"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            cloudSyncStatus === 'syncing' ? 'animate-spin' : ''
                          }`}
                        />
                        Sync Now
                      </button>

                      <button
                        type="button"
                        onClick={handleManualPull}
                        disabled={cloudSyncStatus === 'syncing'}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-200 hover:text-cyan-200 flex items-center gap-1.5"
                      >
                        <DownloadCloud className="w-3.5 h-3.5" />
                        Pull from Cloud
                      </button>
                    </div>

                    {lastSyncedAt && (
                      <p className="text-[11px] font-mono text-slate-500">
                        Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <p className="text-sm font-semibold text-slate-100">
                        Guest Mode (Local Only)
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Sign in with Google or Email to sync chats, Memory Vault, and Quick Actions across devices.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        closeSettings();
                        setAuthOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 flex items-center gap-1.5"
                    >
                      <LogIn className="w-4 h-4" />
                      Sign In
                    </button>
                  </div>
                )}
              </div>

              {syncMessage && (
                <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-200">
                  {syncMessage}
                </div>
              )}

              {!isSupabaseConfigured() && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                  Set <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in your{' '}
                  <code className="font-mono">.env</code> file to activate live Supabase Cloud Auth & Sync.
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-100/90 leading-relaxed">
                  <strong>Zero-Leak Key Vault:</strong> Your OpenRouter, Gemini, and Groq API keys stay strictly inside this browser&apos;s <code className="font-mono">localStorage</code>. <code className="font-mono">sanitizeStateForCloud()</code> strips <code className="font-mono">apiConfig.apiKey</code> before every Supabase upsert.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
