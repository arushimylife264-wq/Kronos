import React from 'react';
import {
  Menu,
  Settings,
  Layers,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { useKronosStore } from '../store/useKronosStore';
import type { AiStatus, CloudSyncStatus, StageMode } from '../types/kronos';

const SYNC_DOT_STYLES: Record<CloudSyncStatus, { dot: string; label: string }> = {
  synced: { dot: 'bg-emerald-400 shadow-[0_0_8px_#10b981]', label: 'Cloud Synced' },
  syncing: { dot: 'bg-cyan-400 animate-pulse shadow-[0_0_8px_#22d3ee]', label: 'Syncing...' },
  local: { dot: 'bg-slate-500', label: 'Local Guest Mode' },
  error: { dot: 'bg-rose-500 shadow-[0_0_8px_#f43f5e]', label: 'Sync Error' }
};

const AI_STATUS_BADGE: Record<AiStatus, { color: string; text: string }> = {
  idle: { color: 'text-cyan-400', text: 'READY' },
  listening: { color: 'text-emerald-400', text: 'LISTENING' },
  thinking: { color: 'text-amber-400', text: 'THINKING' },
  coding: { color: 'text-violet-400', text: 'CODING' },
  speaking: { color: 'text-cyan-300', text: 'SPEAKING' }
};

const STAGE_LABEL: Record<StageMode, string> = {
  split: 'Split',
  full: 'Voice',
  pill: 'Pill'
};

export const Header: React.FC = () => {
  const {
    setSidebarOpen,
    cloudSyncStatus,
    aiStatus,
    stageMode,
    cycleStageMode,
    openSettings
  } = useKronosStore();

  const syncInfo = SYNC_DOT_STYLES[cloudSyncStatus];
  const statusInfo = AI_STATUS_BADGE[aiStatus];

  const StageIcon =
    stageMode === 'full'
      ? Minimize2
      : stageMode === 'pill'
        ? Maximize2
        : Layers;

  return (
    <header className="shrink-0 h-14 px-3 sm:px-4 border-b border-slate-800/80 kronos-glass flex items-center justify-between gap-2 z-30">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open sessions drawer"
          className="p-2 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-slate-800/70 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold tracking-wider text-sm sm:text-base bg-gradient-to-r from-cyan-300 via-cyan-400 to-emerald-400 bg-clip-text text-transparent whitespace-nowrap">
              KRONOS OS
            </span>
            <span
              title={syncInfo.label}
              className={`w-2 h-2 rounded-full shrink-0 ${syncInfo.dot}`}
            />
          </div>
          <span
            className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold tracking-widest bg-slate-900/90 border border-slate-800 ${statusInfo.color}`}
          >
            {statusInfo.text}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={cycleStageMode}
          title={`Stage Mode: ${STAGE_LABEL[stageMode]} (tap to cycle)`}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 hover:bg-cyan-500/20 transition-colors"
        >
          <StageIcon className="w-3.5 h-3.5" />
          <span>{STAGE_LABEL[stageMode]}</span>
        </button>

        <button
          type="button"
          onClick={() => openSettings('ai')}
          aria-label="Open Settings"
          className="p-2 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-slate-800/70 transition-colors"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
};
