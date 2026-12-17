import React, { useMemo, useState } from 'react';
import { X, Smartphone, Monitor, RotateCw, Download } from 'lucide-react';
import JSZip from 'jszip';
import { useKronosStore } from '../store/useKronosStore';

function buildPreviewDocument(code: string, language: string): string {
  const lowerLang = language.toLowerCase();
  if (lowerLang === 'html' || /<html[\s>]|<!doctype/i.test(code)) {
    return code;
  }
  if (lowerLang === 'svg') {
    return `<!doctype html><html><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#060912;color:#e2e8f0;">${code}</body></html>`;
  }
  if (lowerLang === 'css') {
    return `<!doctype html><html><head><style>${code}</style></head><body style="padding:24px;font-family:sans-serif;"><h1>CSS Preview</h1><p>Styled element preview.</p><button>Action</button></body></html>`;
  }
  if (lowerLang === 'js' || lowerLang === 'javascript') {
    return `<!doctype html><html><body style="margin:0;padding:16px;background:#060912;color:#e2e8f0;font-family:monospace;"><div id="app"></div><pre id="console"></pre><script>
      const out = document.getElementById('console');
      const log = (...args) => { out.textContent += args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ') + '\\n'; };
      console.log = log; console.error = log;
      try { ${code} } catch (e) { log('Error:', e.message); }
    </script></body></html>`;
  }
  return `<!doctype html><html><body style="margin:0;padding:16px;background:#060912;color:#e2e8f0;font-family:sans-serif;">${code}</body></html>`;
}

export const PreviewModal: React.FC = () => {
  const { previewPayload, setPreviewPayload } = useKronosStore();
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [reloadKey, setReloadKey] = useState(0);

  const srcDoc = useMemo(() => {
    if (!previewPayload) return '';
    return buildPreviewDocument(previewPayload.code, previewPayload.language);
  }, [previewPayload]);

  if (!previewPayload) return null;

  const handleExportZip = async () => {
    const zip = new JSZip();
    zip.file('index.html', srcDoc);
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kronos-preview-export.zip';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-5xl h-[90dvh] rounded-2xl bg-[#0b1120] border border-cyan-500/30 flex flex-col overflow-hidden shadow-2xl">
        {/* Top Toolbar */}
        <div className="shrink-0 px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
            <h3 className="font-display text-xs sm:text-sm font-bold tracking-wider text-cyan-200 truncate">
              LIVE SANDBOX PREVIEW
            </h3>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center rounded-lg bg-slate-900 border border-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1 transition-colors ${
                  viewport === 'mobile'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Mobile (390px)"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">390px</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1 transition-colors ${
                  viewport === 'desktop'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Desktop"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Desktop</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              title="Reload Preview"
              className="p-2 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-slate-800"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleExportZip}
              title="Download ZIP"
              className="p-2 rounded-lg text-slate-300 hover:text-emerald-300 hover:bg-slate-800"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setPreviewPayload(null)}
              aria-label="Close preview"
              className="p-2 rounded-lg text-slate-300 hover:text-rose-400 hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sandboxed Iframe Container (strictly no allow-popups) */}
        <div className="flex-1 bg-[#060912] flex items-center justify-center p-2 sm:p-4 overflow-auto">
          <iframe
            key={reloadKey}
            title="KRONOS Live Preview"
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-forms allow-modals"
            className={`h-full bg-white rounded-xl border border-slate-700/80 shadow-xl transition-all duration-200 ${
              viewport === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
