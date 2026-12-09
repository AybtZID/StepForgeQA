import { Monitor, Play, Square } from 'lucide-react';

export type WorkspaceTab = 'recorder' | 'testcases' | 'history';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  isRunning: boolean;
  canRun: boolean;
  headless: boolean;
  runWindowHref: string;
  onToggleHeadless: (headless: boolean) => void;
  onRunOrStop: (options?: { launchedByAnchor?: boolean }) => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'recorder', label: 'Recorder & Code' },
  { id: 'testcases', label: 'Test Cases' },
  { id: 'history', label: 'Run History' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  isRunning,
  canRun,
  headless,
  runWindowHref,
  onToggleHeadless,
  onRunOrStop,
}: TopBarProps) {
  return (
    <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-6 shrink-0">
      <button
        type="button"
        onClick={() => onSelectTab('recorder')}
        className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
      >
        StepForge QA
      </button>

      <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Workspace Views">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
              {isActive && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600" />}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2.5 shrink-0">
        <div
          role="group"
          aria-label="Execution Mode"
          className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-md p-0.5"
        >
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onToggleHeadless(false)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              !headless
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Monitor className="w-3 h-3" />
            <span>Window</span>
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onToggleHeadless(true)}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              headless
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Headless
          </button>
        </div>

        {isRunning ? (
          <button
            type="button"
            onClick={() => onRunOrStop()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Stop Run</span>
          </button>
        ) : !canRun ? (
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-blue-600 text-white opacity-45 cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{headless ? 'Run Headless' : 'Run Automation'}</span>
          </button>
        ) : headless ? (
          <button
            type="button"
            onClick={() => onRunOrStop()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Headless</span>
          </button>
        ) : (
          <a
            href={runWindowHref}
            target="stepforge_runner_window"
            rel="opener"
            onClick={() => onRunOrStop({ launchedByAnchor: true })}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Automation</span>
          </a>
        )}
      </div>
    </header>
  );
}
