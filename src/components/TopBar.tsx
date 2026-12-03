import { Play, Square } from 'lucide-react';

export type WorkspaceTab = 'recorder' | 'testcases' | 'selenium' | 'history';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  isRunning: boolean;
  canRun: boolean;
  onRunOrStop: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'recorder', label: 'Recorder' },
  { id: 'testcases', label: 'Test Cases' },
  { id: 'selenium', label: 'Selenium Code' },
  { id: 'history', label: 'Run History' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  isRunning,
  canRun,
  onRunOrStop,
}: TopBarProps) {
  return (
    <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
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
                isActive
                  ? 'text-slate-900'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onRunOrStop}
          disabled={!canRun && !isRunning}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            isRunning
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-blue-600 hover:bg-blue-700 text-white'
          }`}
        >
          {isRunning ? (
            <>
              <Square className="w-3.5 h-3.5" />
              <span>Stop Run</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              <span>Run Automation</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
