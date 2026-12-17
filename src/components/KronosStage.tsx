import React from 'react';
import { Mic, MicOff, Volume2, Square } from 'lucide-react';
import { useKronosStore } from '../store/useKronosStore';
import { stopKronosSpeech } from '../lib/voice';
import type { AiStatus } from '../types/kronos';

interface KronosStageProps {
  onToggleMic: () => void;
  isRecording: boolean;
}

const STATUS_THEME: Record<
  AiStatus,
  { primary: string; secondary: string; glow: string; label: string }
> = {
  idle: {
    primary: '#22d3ee',
    secondary: '#10b981',
    glow: 'rgba(34, 211, 238, 0.25)',
    label: 'SYSTEM ONLINE'
  },
  listening: {
    primary: '#10b981',
    secondary: '#34d399',
    glow: 'rgba(16, 185, 129, 0.35)',
    label: 'LISTENING'
  },
  thinking: {
    primary: '#f59e0b',
    secondary: '#fbbf24',
    glow: 'rgba(245, 158, 11, 0.35)',
    label: 'NEURAL PROCESSING'
  },
  coding: {
    primary: '#a855f7',
    secondary: '#22d3ee',
    glow: 'rgba(168, 85, 247, 0.35)',
    label: 'SYNTHESIZING CODE'
  },
  speaking: {
    primary: '#38bdf8',
    secondary: '#10b981',
    glow: 'rgba(56, 189, 248, 0.42)',
    label: 'TRANSMITTING VOICE'
  }
};

const BAR_WEIGHTS = [0.4, 0.65, 0.85, 1, 0.72, 0.95, 1, 0.82, 0.55, 0.9, 0.65, 0.42];

export const KronosStage: React.FC<KronosStageProps> = ({
  onToggleMic,
  isRecording
}) => {
  const {
    stageMode,
    setStageMode,
    aiStatus,
    voiceEnergy,
    isScrolling,
    isKeyboardOpen,
    setAiStatus
  } = useKronosStore();

  const theme = STATUS_THEME[aiStatus];
  const isPaused = isScrolling || isKeyboardOpen;
  const isActiveAudio = aiStatus === 'speaking' || aiStatus === 'listening';

  // Minimized Pill Mode (also active automatically when mobile keyboard is open)
  if (stageMode === 'pill' || isKeyboardOpen) {
    return (
      <div className="shrink-0 px-3 py-1.5 border-b border-slate-800/70 bg-[#0b1120]/90 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStageMode('split')}
          className="flex items-center gap-2.5 min-w-0 text-left group"
          title="Expand KRONOS Stage"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 transition-colors"
            style={{
              backgroundColor: theme.primary,
              boxShadow: `0 0 10px ${theme.primary}`
            }}
          />
          <span className="font-display text-[11px] tracking-widest text-slate-200 group-hover:text-cyan-300 transition-colors">
            {theme.label}
          </span>
        </button>

        {/* Compact Equalizer Bars */}
        <div className="flex items-center gap-1 h-4">
          {BAR_WEIGHTS.slice(0, 8).map((weight, idx) => {
            const scale = isActiveAudio
              ? Math.max(0.25, Math.min(1, weight * (0.45 + voiceEnergy * 0.75)))
              : aiStatus === 'thinking' || aiStatus === 'coding'
                ? 0.35 + ((idx % 3) * 0.2)
                : 0.22;
            return (
              <span
                key={idx}
                className="w-1 rounded-full transition-transform duration-150"
                style={{
                  height: '14px',
                  backgroundColor: idx % 2 === 0 ? theme.primary : theme.secondary,
                  transform: `scaleY(${scale})`
                }}
              />
            );
          })}
        </div>

        {aiStatus === 'speaking' && (
          <button
            type="button"
            onClick={() => {
              stopKronosSpeech();
              setAiStatus('idle');
            }}
            className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1"
          >
            <Square className="w-2.5 h-2.5 fill-current" />
            STOP
          </button>
        )}
      </div>
    );
  }

  const isFull = stageMode === 'full';
  const orbSize = isFull ? 230 : 124;

  return (
    <section
      className={`shrink-0 relative overflow-hidden border-b border-slate-800/80 kronos-grid-bg flex flex-col items-center justify-center transition-all duration-300 ${
        isFull ? 'flex-1 min-h-0 px-4 py-6' : 'h-40 sm:h-44 px-4 py-2'
      } ${isPaused ? 'kronos-paused' : ''}`}
    >
      {/* Ambient Radial Glow */}
      <div
        className="pointer-events-none absolute rounded-full blur-3xl transition-colors duration-500"
        style={{
          width: isFull ? 320 : 190,
          height: isFull ? 320 : 190,
          background: theme.glow
        }}
      />

      {/* Lightweight GPU-Friendly SVG Cyber-Guardian Core */}
      <div
        className="relative flex items-center justify-center"
        style={{ width: orbSize, height: orbSize }}
      >
        <svg
          viewBox="0 0 200 200"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          {/* Outer Rotating Segmented Ring */}
          <g className="origin-center animate-kronos-spin">
            <circle
              cx="100"
              cy="100"
              r="88"
              fill="none"
              stroke={theme.primary}
              strokeWidth="1.5"
              strokeDasharray="28 14 8 14"
              opacity="0.55"
            />
            <circle
              cx="100"
              cy="100"
              r="76"
              fill="none"
              stroke={theme.secondary}
              strokeWidth="1"
              strokeDasharray="6 10"
              opacity="0.45"
            />
          </g>

          {/* Counter-Rotating Inner HUD Reticle */}
          <g className="origin-center animate-kronos-spin-rev">
            <polygon
              points="100,32 159,66 159,134 100,168 41,134 41,66"
              fill="rgba(6, 9, 18, 0.72)"
              stroke={theme.primary}
              strokeWidth="2"
              opacity="0.85"
            />
            <circle
              cx="100"
              cy="100"
              r="46"
              fill="none"
              stroke={theme.secondary}
              strokeWidth="1.5"
              strokeDasharray="18 12"
              opacity="0.7"
            />
          </g>

          {/* Audio-Reactive Core Pulse */}
          <circle
            cx="100"
            cy="100"
            r={24 + voiceEnergy * 10}
            fill={theme.glow}
            stroke={theme.primary}
            strokeWidth="2.5"
            className="origin-center animate-kronos-pulse transition-all duration-100"
          />

          {/* Audio-Reactive Equalizer Bars Inside Core */}
          <g transform="translate(64, 100)">
            {BAR_WEIGHTS.map((weight, i) => {
              const dynamicHeight = isActiveAudio
                ? Math.max(6, Math.round(weight * (12 + voiceEnergy * 34)))
                : aiStatus === 'thinking' || aiStatus === 'coding'
                  ? 10 + ((i * 5) % 16)
                  : 6 + Math.round(weight * 6);
              return (
                <rect
                  key={i}
                  x={i * 6}
                  y={-dynamicHeight / 2}
                  width="3.5"
                  height={dynamicHeight}
                  rx="2"
                  fill={i % 2 === 0 ? theme.primary : theme.secondary}
                  className="transition-all duration-100"
                />
              );
            })}
          </g>
        </svg>
      </div>

      {/* Status & Full-Screen Voice Controls */}
      <div className="relative z-10 mt-2 flex flex-col items-center gap-2">
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full"
            style={{
              backgroundColor: theme.primary,
              boxShadow: `0 0 8px ${theme.primary}`
            }}
          />
          <span className="font-display text-xs tracking-[0.2em] text-slate-200">
            {theme.label}
          </span>
        </div>

        {isFull && (
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleMic}
              className={`px-5 py-3 rounded-2xl font-display text-xs tracking-wider font-semibold flex items-center gap-2 border transition-all ${
                isRecording
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                  : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25'
              }`}
            >
              {isRecording ? (
                <>
                  <MicOff className="w-4 h-4" />
                  STOP LISTENING
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  TAP TO SPEAK
                </>
              )}
            </button>

            {aiStatus === 'speaking' && (
              <button
                type="button"
                onClick={() => {
                  stopKronosSpeech();
                  setAiStatus('idle');
                }}
                className="px-4 py-3 rounded-2xl font-display text-xs tracking-wider font-semibold bg-rose-500/20 border border-rose-500/40 text-rose-200 hover:bg-rose-500/30 flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" />
                MUTE
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
