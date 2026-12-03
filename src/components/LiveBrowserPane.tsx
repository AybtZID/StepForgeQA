import { useState, useEffect, type RefObject } from 'react';
import { CircleDot, Crosshair, RotateCw, Square } from 'lucide-react';
import type { BrowserMode } from '../types/qa.ts';

interface LiveBrowserPaneProps {
  iframeRef: RefObject<HTMLIFrameElement | null>;
  frameKey: number;
  targetUrl: string;
  iframeSrc: string;
  mode: BrowserMode;
  playbackDelayMs: number;
  runningStepLabel: string | null;
  bridgeConnected: boolean;
  onNavigateUrl: (url: string) => void;
  onToggleRecord: () => void;
  onToggleAssertSpy: () => void;
  onChangePlaybackDelay: (ms: number) => void;
  onReloadFrame: () => void;
}

export function LiveBrowserPane({
  iframeRef,
  frameKey,
  targetUrl,
  iframeSrc,
  mode,
  playbackDelayMs,
  runningStepLabel,
  bridgeConnected,
  onNavigateUrl,
  onToggleRecord,
  onToggleAssertSpy,
  onChangePlaybackDelay,
  onReloadFrame,
}: LiveBrowserPaneProps) {
  const [urlInput, setUrlInput] = useState(targetUrl);

  useEffect(() => {
    setUrlInput(targetUrl);
  }, [targetUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('/') && !trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      onNavigateUrl(`https://${trimmed}`);
      return;
    }
    onNavigateUrl(trimmed);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden min-h-[640px] h-[calc(100vh-205px)]">
      <div className="p-3 border-b border-slate-200 bg-slate-50/70 space-y-2.5">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Enter /demo/store or https://demoqa.com/"
            aria-label="Target Website URL"
            className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open URL
          </button>
          <button
            type="button"
            onClick={onReloadFrame}
            title="Reload target page"
            className="p-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-md transition-colors shrink-0 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleRecord}
              disabled={mode === 'replay'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                mode === 'record'
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {mode === 'record' ? (
                <>
                  <Square className="w-3 h-3" />
                  <span>Stop Recording</span>
                </>
              ) : (
                <>
                  <CircleDot className="w-3.5 h-3.5" />
                  <span>Record Manual Flow</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAssertSpy}
              disabled={mode === 'replay'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                mode === 'assert'
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{mode === 'assert' ? 'Click Element to Assert' : 'Assert Element'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <label htmlFor="playback-speed" className="text-[11px] text-slate-500 whitespace-nowrap">
              Replay pace
            </label>
            <select
              id="playback-speed"
              value={playbackDelayMs}
              onChange={(e) => onChangePlaybackDelay(Number(e.target.value))}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded text-slate-800"
            >
              <option value={150}>Fast (150ms)</option>
              <option value={400}>Normal (400ms)</option>
              <option value={800}>Visual (800ms)</option>
            </select>
          </div>
        </div>

        {(mode === 'record' || mode === 'assert' || runningStepLabel || !bridgeConnected) && (
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/80">
            {mode === 'record' && (
              <span className="text-red-700 font-medium">
                Recording active — interact with the website below to capture clicks, inputs, selects, and keys.
              </span>
            )}
            {mode === 'assert' && (
              <span className="text-blue-700 font-medium">
                Assert spy active — hover any element below and click it to add a verification step.
              </span>
            )}
            {mode === 'replay' && runningStepLabel && (
              <span className="text-emerald-700 font-medium tabular-nums">
                {runningStepLabel}
              </span>
            )}
            {mode === 'idle' && !bridgeConnected && (
              <span className="text-slate-500">
                Loading target page and initializing recorder bridge...
              </span>
            )}
          </div>
        )}
      </div>

      <div className="relative flex-1 bg-white">
        <iframe
          key={frameKey}
          ref={iframeRef}
          src={iframeSrc}
          title="Target Website Viewport"
          className="w-full h-full border-0"
          sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-modals"
        />
      </div>
    </div>
  );
}
