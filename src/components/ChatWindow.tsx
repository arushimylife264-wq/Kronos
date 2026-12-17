import React, { useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import Prism from 'prismjs';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-sql';
import JSZip from 'jszip';
import {
  Brain,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Play,
  Wrench,
  Archive,
  Globe,
  ExternalLink,
  Volume2,
  Sparkles,
  FileText
} from 'lucide-react';
import { useKronosStore } from '../store/useKronosStore';
import { speakKronos } from '../lib/voice';
import type { ChatMessage } from '../types/kronos';

interface ChatWindowProps {
  onAutoFix: (code: string, language: string) => void;
  onQuickPrompt: (prompt: string) => void;
}

interface ContentSegment {
  type: 'markdown' | 'code';
  content: string;
  language?: string;
}

function extractThinkAndBody(raw: string): {
  thinkText: string;
  isThinkingOpen: boolean;
  bodyText: string;
} {
  const closedMatch = raw.match(/<think>([\s\S]*?)<\/think>/i);
  if (closedMatch) {
    return {
      thinkText: closedMatch[1].trim(),
      isThinkingOpen: false,
      bodyText: raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
    };
  }
  const openIdx = raw.search(/<think>/i);
  if (openIdx !== -1) {
    return {
      thinkText: raw.slice(openIdx + 7).trim(),
      isThinkingOpen: true,
      bodyText: raw.slice(0, openIdx).trim()
    };
  }
  return { thinkText: '', isThinkingOpen: false, bodyText: raw };
}

function splitMarkdownAndCode(body: string): ContentSegment[] {
  const segments: ContentSegment[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(body)) !== null) {
    if (match.index > lastIndex) {
      const md = body.slice(lastIndex, match.index).trim();
      if (md) segments.push({ type: 'markdown', content: md });
    }
    segments.push({
      type: 'code',
      language: (match[1] || 'plaintext').toLowerCase(),
      content: match[2].replace(/\n$/, '')
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < body.length) {
    const remaining = body.slice(lastIndex).trim();
    if (remaining) segments.push({ type: 'markdown', content: remaining });
  }

  return segments;
}

function getFileExtension(language: string): string {
  const map: Record<string, string> = {
    html: 'html',
    htm: 'html',
    svg: 'svg',
    css: 'css',
    js: 'js',
    javascript: 'js',
    ts: 'ts',
    typescript: 'ts',
    tsx: 'tsx',
    jsx: 'jsx',
    py: 'py',
    python: 'py',
    json: 'json',
    sql: 'sql',
    bash: 'sh',
    sh: 'sh'
  };
  return map[language] || 'txt';
}

const CodeBlockCard: React.FC<{
  code: string;
  language: string;
  onAutoFix: (code: string, language: string) => void;
}> = ({ code, language, onAutoFix }) => {
  const [copied, setCopied] = useState(false);
  const setPreviewPayload = useKronosStore((s) => s.setPreviewPayload);

  const canPreview = ['html', 'htm', 'svg', 'css', 'js', 'javascript'].includes(
    language
  );

  const highlightedHtml = useMemo(() => {
    const langKey =
      language === 'html' || language === 'svg'
        ? 'markup'
        : language === 'js'
          ? 'javascript'
          : language === 'ts'
            ? 'typescript'
            : language === 'py'
              ? 'python'
              : language;

    const grammar = Prism.languages[langKey];
    if (!grammar) {
      return DOMPurify.sanitize(
        code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      );
    }
    return DOMPurify.sanitize(Prism.highlight(code, grammar, langKey));
  }, [code, language]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleZipExport = async () => {
    const zip = new JSZip();
    const ext = getFileExtension(language);
    const filename = ext === 'html' ? 'index.html' : `kronos-snippet.${ext}`;
    zip.file(filename, code);
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kronos-${language || 'code'}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-800 bg-[#050811] shadow-lg">
      <div className="px-3 py-2 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap">
        <span className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
          {language || 'code'}
        </span>

        <div className="flex items-center gap-1.5 flex-wrap">
          {canPreview && (
            <button
              type="button"
              onClick={() => setPreviewPayload({ code, language })}
              className="px-2 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 flex items-center gap-1 transition-colors"
            >
              <Play className="w-3 h-3" />
              Live Preview
            </button>
          )}

          <button
            type="button"
            onClick={() => onAutoFix(code, language)}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-violet-500/15 text-violet-300 border border-violet-500/30 hover:bg-violet-500/25 flex items-center gap-1 transition-colors"
          >
            <Wrench className="w-3 h-3" />
            Auto-Fix
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-slate-800 text-slate-200 hover:text-cyan-300 flex items-center gap-1 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                Copy
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleZipExport}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-slate-800 text-slate-200 hover:text-cyan-300 flex items-center gap-1 transition-colors"
          >
            <Archive className="w-3 h-3" />
            ZIP
          </button>
        </div>
      </div>

      <pre className="p-3.5 overflow-x-auto text-xs sm:text-[13px] font-mono leading-relaxed text-slate-200">
        <code dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
      </pre>
    </div>
  );
};

const ThinkAccordion: React.FC<{ text: string; defaultOpen: boolean }> = ({
  text,
  defaultOpen
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="mb-3 rounded-xl border border-amber-500/25 bg-amber-500/5 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3 py-2 flex items-center justify-between text-xs font-mono text-amber-300 hover:bg-amber-500/10 transition-colors"
      >
        <span className="flex items-center gap-1.5">
          <Brain className="w-3.5 h-3.5" />
          NEURAL REASONING
        </span>
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 text-xs text-slate-400 font-mono whitespace-pre-wrap border-t border-amber-500/15 leading-relaxed">
          {text}
        </div>
      )}
    </div>
  );
};

const MessageBubble: React.FC<{
  message: ChatMessage;
  onAutoFix: (code: string, language: string) => void;
}> = ({ message, onAutoFix }) => {
  const { setAiStatus, setVoiceEnergy } = useKronosStore();
  const isUser = message.role === 'user';

  const { thinkText, isThinkingOpen, bodyText } = useMemo(
    () => extractThinkAndBody(message.content),
    [message.content]
  );

  const segments = useMemo(() => splitMarkdownAndCode(bodyText), [bodyText]);

  const handleSpeakMessage = () => {
    speakKronos(bodyText, {
      onStart: () => setAiStatus('speaking'),
      onEnergy: (e) => setVoiceEnergy(e),
      onEnd: () => {
        setVoiceEnergy(0);
        setAiStatus('idle');
      }
    });
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] sm:max-w-[75%] rounded-2xl rounded-br-sm px-4 py-3 bg-gradient-to-br from-cyan-500/20 to-emerald-500/15 border border-cyan-500/35 text-slate-100 shadow-md">
          {message.attachments && message.attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {message.attachments.map((att) =>
                att.kind === 'image' && att.content ? (
                  <img
                    key={att.id}
                    src={att.content}
                    alt={att.name}
                    className="w-20 h-20 object-cover rounded-lg border border-cyan-400/30"
                  />
                ) : (
                  <div
                    key={att.id}
                    className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-[11px] font-mono text-cyan-200 flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[140px]">{att.name}</span>
                  </div>
                )
              )}
            </div>
          )}
          <p className="text-sm whitespace-pre-wrap leading-relaxed">
            {message.content}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div
        className={`w-full max-w-[96%] sm:max-w-[86%] rounded-2xl rounded-bl-sm px-4 py-3.5 border shadow-lg ${
          message.isError
            ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
            : 'bg-[#0b1120]/90 border-slate-800/90 text-slate-100'
        }`}
      >
        {/* Assistant Meta Row */}
        <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display font-bold tracking-wider text-cyan-400">
              KRONOS
            </span>
            {message.route && (
              <span className="px-1.5 py-0.5 rounded bg-slate-800/90 text-emerald-300 uppercase">
                {message.route}
              </span>
            )}
            {message.modelUsed && (
              <span className="truncate max-w-[170px] text-slate-500">
                {message.modelUsed}
              </span>
            )}
          </div>

          {!message.isStreaming && bodyText && (
            <button
              type="button"
              onClick={handleSpeakMessage}
              title="Speak response"
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-cyan-300 transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Collapsible <think> Reasoning */}
        {thinkText && (
          <ThinkAccordion text={thinkText} defaultOpen={isThinkingOpen} />
        )}

        {/* Markdown + Code Blocks */}
        <div className="text-sm">
          {segments.map((seg, idx) =>
            seg.type === 'code' ? (
              <CodeBlockCard
                key={idx}
                code={seg.content}
                language={seg.language || 'plaintext'}
                onAutoFix={onAutoFix}
              />
            ) : (
              <div
                key={idx}
                className="kronos-markdown"
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(
                    marked.parse(seg.content, { async: false }) as string
                  )
                }}
              />
            )
          )}

          {message.isStreaming && (
            <span className="inline-block w-2 h-4 ml-1 align-middle bg-cyan-400 animate-pulse rounded-sm" />
          )}
        </div>

        {/* Smart App Bridge Deep-Link Action Cards */}
        {message.appActions && message.appActions.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {message.appActions.map((action) => (
              <a
                key={action.id}
                href={action.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 flex items-center justify-between gap-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-300 truncate">
                    {action.label}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {action.description}
                  </p>
                </div>
                <ExternalLink className="w-4 h-4 text-emerald-400 shrink-0" />
              </a>
            ))}
          </div>
        )}

        {/* Live Web Grounding Citations */}
        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-800/80">
            <p className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 mb-2 flex items-center gap-1.5">
              <Globe className="w-3 h-3" />
              Live Web Sources
            </p>
            <div className="flex flex-wrap gap-1.5">
              {message.sources.map((src, i) => (
                <a
                  key={`${src.url}-${i}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] bg-slate-900 border border-slate-700/80 text-cyan-200 hover:border-cyan-400/60 transition-colors max-w-full"
                >
                  <span className="text-slate-500 font-mono">[{i + 1}]</span>
                  <span className="truncate max-w-[180px]">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const STARTER_PROMPTS = [
  'Build an interactive neon cyberpunk timer in a single HTML file',
  'Explain quantum entanglement simply with an analogy',
  'Play Alan Walker Faded on YouTube',
  'Help me architect a scalable TypeScript state store'
];

export const ChatWindow: React.FC<ChatWindowProps> = ({
  onAutoFix,
  onQuickPrompt
}) => {
  const { sessions, activeSessionId, stageMode, setScrolling } = useKronosStore();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  const messages = activeSession?.messages || [];

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, messages[messages.length - 1]?.content]);

  const handleScroll = () => {
    setScrolling(true);
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      setScrolling(false);
    }, 180);
  };

  // In full-screen voice mode, keep the stage dominant
  if (stageMode === 'full') {
    return null;
  }

  return (
    <main
      ref={scrollRef}
      onScroll={handleScroll}
      className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-4"
    >
      {messages.length === 0 ? (
        <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center max-w-xl mx-auto px-2">
          <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-wider bg-gradient-to-r from-cyan-300 to-emerald-400 bg-clip-text text-transparent">
            KRONOS OS READY
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1.5 mb-5">
            Engineered by Pragyan Sharma • Multi-Provider AI, Live Web Grounding & Voice Core
          </p>

          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onQuickPrompt(prompt)}
                className="text-left p-3 rounded-xl bg-[#0b1120]/90 border border-slate-800 hover:border-cyan-500/45 text-xs text-slate-300 hover:text-cyan-100 transition-all"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} onAutoFix={onAutoFix} />
          ))}
        </div>
      )}
    </main>
  );
};
