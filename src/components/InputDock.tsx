import React, { useEffect, useRef, useState } from 'react';
import {
  Globe,
  Database,
  Volume2,
  VolumeX,
  Paperclip,
  Mic,
  MicOff,
  Send,
  Square,
  X,
  FileText
} from 'lucide-react';
import { useKronosStore } from '../store/useKronosStore';
import { stopKronosSpeech } from '../lib/voice';
import type { Attachment } from '../types/kronos';

interface InputDockProps {
  onSend: (text: string, attachments: Attachment[]) => void;
  onStopStreaming: () => void;
  isStreaming: boolean;
  isRecording: boolean;
  interimTranscript: string;
  onToggleMic: () => void;
}

const MAX_FILES = 10;

async function readFileAsAttachment(file: File): Promise<Attachment> {
  const isImage = file.type.startsWith('image/');
  const content = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    if (isImage) {
      reader.readAsDataURL(file);
    } else {
      reader.readAsText(file);
    }
  });

  return {
    id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    mimeType: file.type || 'text/plain',
    size: file.size,
    kind: isImage ? 'image' : 'text',
    content
  };
}

export const InputDock: React.FC<InputDockProps> = ({
  onSend,
  onStopStreaming,
  isStreaming,
  isRecording,
  interimTranscript,
  onToggleMic
}) => {
  const {
    webSearchEnabled,
    toggleWebSearch,
    memories,
    voiceEnabled,
    toggleVoice,
    openSettings
  } = useKronosStore();

  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [text, interimTranscript]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const slotsLeft = Math.max(0, MAX_FILES - attachments.length);
    const chosen = files.slice(0, slotsLeft);
    const loaded = await Promise.all(chosen.map(readFileAsAttachment));
    setAttachments((prev) => [...prev, ...loaded]);
    e.target.value = '';
  };

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;
    onSend(trimmed, attachments);
    setText('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming) handleSubmit();
    }
  };

  const handleToggleVoice = () => {
    if (voiceEnabled) {
      stopKronosSpeech();
    }
    toggleVoice();
  };

  return (
    <footer className="shrink-0 border-t border-slate-800/80 kronos-glass px-3 sm:px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-30">
      <div className="max-w-4xl mx-auto">
        {/* Control Pills Row */}
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={toggleWebSearch}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border flex items-center gap-1.5 transition-colors ${
                webSearchEnabled
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Web Search</span>
            </button>

            <button
              type="button"
              onClick={() => openSettings('memory')}
              className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-900/80 border border-slate-800 text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300 flex items-center gap-1.5 transition-colors"
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>Memory ({memories.length})</span>
            </button>

            {/* Single Bottom-Dock Voice ON/OFF Toggle */}
            <button
              type="button"
              onClick={handleToggleVoice}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border flex items-center gap-1.5 transition-colors ${
                voiceEnabled
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {voiceEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span>Voice {voiceEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {attachments.length > 0 && (
            <span className="text-[10px] font-mono text-cyan-400">
              {attachments.length}/{MAX_FILES} files
            </span>
          )}
        </div>

        {/* Attachment Preview Strip */}
        {attachments.length > 0 && (
          <div className="mb-2 flex items-center gap-2 overflow-x-auto pb-1">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700/80 text-xs text-slate-200"
              >
                {att.kind === 'image' ? (
                  <img
                    src={att.content}
                    alt={att.name}
                    className="w-8 h-8 rounded object-cover"
                  />
                ) : (
                  <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                )}
                <span className="max-w-[110px] truncate text-[11px] font-mono">
                  {att.name}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                  }
                  aria-label={`Remove ${att.name}`}
                  className="p-0.5 rounded-full bg-slate-800 text-slate-400 hover:text-rose-400"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Main Input Bar */}
        <div className="flex items-end gap-2 bg-[#060912]/90 border border-slate-700/80 focus-within:border-cyan-500/60 rounded-2xl p-2 shadow-inner transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.txt,.md,.json,.js,.ts,.tsx,.jsx,.html,.css,.py,.csv,.sql"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={attachments.length >= MAX_FILES}
            title="Attach files or images (up to 10)"
            className="p-2.5 rounded-xl text-slate-400 hover:text-cyan-300 hover:bg-slate-800/80 disabled:opacity-40 transition-colors shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={isRecording && interimTranscript ? interimTranscript : text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isRecording
                ? 'Listening... speak now'
                : 'Message KRONOS OS...'
            }
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 resize-none focus:outline-none py-2 max-h-36 leading-relaxed"
          />

          <button
            type="button"
            onClick={onToggleMic}
            title={isRecording ? 'Stop recording' : 'Voice input (Web Speech / Groq Whisper)'}
            className={`p-2.5 rounded-xl transition-all shrink-0 ${
              isRecording
                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50 animate-pulse'
                : 'text-slate-400 hover:text-emerald-300 hover:bg-slate-800/80'
            }`}
          >
            {isRecording ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              title="Stop generating"
              className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30 transition-colors shrink-0"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!text.trim() && attachments.length === 0}
              title="Send message"
              className="p-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-semibold hover:brightness-110 disabled:opacity-35 transition-all shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </footer>
  );
};
