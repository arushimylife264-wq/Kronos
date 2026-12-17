import React, { useRef, useState } from 'react';
import {
  Plus,
  X,
  MessageSquare,
  Trash2,
  Zap,
  LogIn,
  LogOut,
  User as UserIcon,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { useKronosStore } from '../store/useKronosStore';
import { signOutUser } from '../lib/supabase';

interface SidebarProps {
  onQuickCommand: (prompt: string) => void;
}

const QUICK_COMMANDS = [
  { label: 'Build Landing Page', prompt: 'Build a sleek responsive dark neon HTML landing page with CSS animations.' },
  { label: 'Debug & Optimize Code', prompt: 'Help me debug and optimize a TypeScript React component.' },
  { label: 'Study Concept Brief', prompt: 'Explain a complex topic clearly with step-by-step examples.' },
  { label: 'Play on YouTube', prompt: 'Play lo-fi coding beats on YouTube' }
];

export const Sidebar: React.FC<SidebarProps> = ({ onQuickCommand }) => {
  const {
    isSidebarOpen,
    setSidebarOpen,
    sessions,
    activeSessionId,
    createSession,
    setActiveSession,
    deleteSession,
    authUser,
    setAuthUser,
    setAuthOpen,
    openSettings
  } = useKronosStore();

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const pendingSession = sessions.find((s) => s.id === pendingDeleteId) || null;

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = (sessionId: string) => {
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      setPendingDeleteId(sessionId);
    }, 500);
  };

  const handleTouchStart = (e: React.TouchEvent, sessionId: string) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    handlePointerDown(sessionId);
  };

  const handleTouchMove = (e: React.TouchEvent, sessionId: string) => {
    const startX = touchStartXRef.current;
    const currentX = e.touches[0]?.clientX ?? null;
    if (startX !== null && currentX !== null) {
      const deltaX = startX - currentX;
      if (Math.abs(deltaX) > 12) {
        clearLongPress();
      }
      // Left swipe (> 68px) triggers delete confirmation
      if (deltaX > 68) {
        touchStartXRef.current = null;
        setPendingDeleteId(sessionId);
      }
    }
  };

  const handleTouchEnd = () => {
    touchStartXRef.current = null;
    clearLongPress();
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAuthUser(null);
  };

  if (!isSidebarOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={() => setSidebarOpen(false)}
      />

      {/* Drawer */}
      <aside className="relative w-80 max-w-[85vw] h-full bg-[#0b1120] border-r border-slate-800/90 flex flex-col shadow-2xl z-10">
        {/* Drawer Header */}
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-sm tracking-wider text-cyan-300">
              KRONOS OS
            </h2>
            <p className="text-[11px] text-slate-400">Engineered by Pragyan Sharma</p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              createSession();
              setSidebarOpen(false);
            }}
            className="w-full py-2.5 px-3 rounded-xl font-display text-xs tracking-wider font-semibold bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 border border-cyan-500/40 text-cyan-200 hover:from-cyan-500/30 hover:to-emerald-500/30 flex items-center justify-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4" />
            NEW CHAT
          </button>
        </div>

        {/* Session List */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1.5">
          <div className="px-1 py-1 text-[10px] font-mono uppercase tracking-widest text-slate-500 flex items-center justify-between">
            <span>Sessions ({sessions.length})</span>
            <span>Hold / Swipe to delete</span>
          </div>

          {sessions.map((session) => {
            const isActive = session.id === activeSessionId;
            return (
              <div
                key={session.id}
                onMouseDown={() => handlePointerDown(session.id)}
                onMouseUp={clearLongPress}
                onMouseLeave={clearLongPress}
                onTouchStart={(e) => handleTouchStart(e, session.id)}
                onTouchMove={(e) => handleTouchMove(e, session.id)}
                onTouchEnd={handleTouchEnd}
                className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                  isActive
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-100'
                    : 'bg-slate-900/50 border-slate-800/70 text-slate-300 hover:bg-slate-800/70'
                }`}
                onClick={() => {
                  setActiveSession(session.id);
                  setSidebarOpen(false);
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <MessageSquare
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-cyan-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{session.title}</p>
                    <p className="text-[10px] text-slate-500">
                      {session.messages.length} msgs
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPendingDeleteId(session.id);
                  }}
                  aria-label={`Delete ${session.title}`}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-70 group-hover:opacity-100 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          {/* Quick Commands */}
          <div className="pt-4">
            <div className="px-1 pb-2 text-[10px] font-mono uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
              <Zap className="w-3 h-3 text-emerald-400" />
              <span>Quick Commands</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd.label}
                  type="button"
                  onClick={() => {
                    onQuickCommand(cmd.prompt);
                    setSidebarOpen(false);
                  }}
                  className="text-left px-3 py-2 rounded-lg text-xs text-slate-300 bg-slate-900/60 border border-slate-800/70 hover:border-emerald-500/40 hover:text-emerald-200 transition-colors"
                >
                  {cmd.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Account / Login Card */}
        <div className="p-3 border-t border-slate-800/80 bg-[#060912]/70 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {authUser ? (
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-emerald-500/30 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  openSettings('account');
                }}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                {authUser.avatarUrl ? (
                  <img
                    src={authUser.avatarUrl}
                    alt={authUser.name}
                    className="w-8 h-8 rounded-full border border-emerald-400/50 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100 truncate">
                    {authUser.name}
                  </p>
                  <p className="text-[10px] text-emerald-400 flex items-center gap-1 truncate">
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    Cloud Sync Active
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                title="Sign Out"
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-200">Guest Mode</p>
                <p className="text-[10px] text-slate-400 truncate">
                  Sign in to sync chats & memory
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  setAuthOpen(true);
                }}
                className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/30 flex items-center gap-1.5 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* In-Page Session Delete Confirmation Modal */}
      {pendingSession && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[#0b1120] border border-rose-500/40 p-5 shadow-2xl">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  Delete Session?
                </h3>
                <p className="text-xs text-slate-400 truncate max-w-[220px]">
                  {pendingSession.title}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-300 mb-5">
              This permanently removes all messages in this chat session.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteId(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteSession(pendingSession.id);
                  setPendingDeleteId(null);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
