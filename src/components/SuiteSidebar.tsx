import { useRef } from 'react';
import { FileSpreadsheet, FileUp, Globe, Plus, Trash2 } from 'lucide-react';
import { DEMO_TARGETS, type TestRunResult, type TestSuite } from '../types/qa.ts';

interface SuiteSidebarProps {
  suites: TestSuite[];
  activeSuiteId: string;
  runHistory: TestRunResult[];
  onSelectSuite: (id: string) => void;
  onCreateSuite: () => void;
  onDeleteSuite: (id: string) => void;
  onLoadDemoTarget: (url: string, title: string) => void;
  onImportFile: (file: File) => void;
}

export function SuiteSidebar({
  suites,
  activeSuiteId,
  runHistory,
  onSelectSuite,
  onCreateSuite,
  onDeleteSuite,
  onLoadDemoTarget,
  onImportFile,
}: SuiteSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-y-auto">
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-500 tracking-tight">
            Test Suites
          </h2>
          <button
            type="button"
            onClick={onCreateSuite}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Suite</span>
          </button>
        </div>

        <div className="space-y-1">
          {suites.map((suite) => {
            const isSelected = suite.id === activeSuiteId;
            const latestRun = runHistory.find((r) => r.suiteId === suite.id);
            return (
              <div
                key={suite.id}
                className={`group flex items-start justify-between gap-2 px-2.5 py-2 rounded-md transition-colors ${
                  isSelected
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSuite(suite.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="text-xs font-semibold truncate">{suite.name}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500 flex items-center gap-1.5 tabular-nums truncate">
                    <span>{suite.testCaseId}</span>
                    <span aria-hidden="true">·</span>
                    <span>{suite.steps.length} steps</span>
                    {latestRun && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            latestRun.status === 'passed'
                              ? 'text-emerald-700 font-medium'
                              : 'text-red-600 font-medium'
                          }
                        >
                          {latestRun.status === 'passed' ? 'Pass' : 'Fail'}
                        </span>
                      </>
                    )}
                  </div>
                </button>
                {suites.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteSuite(suite.id)}
                    title="Delete suite"
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-b border-slate-200">
        <h2 className="text-xs font-semibold text-slate-500 tracking-tight mb-2.5">
          Built-in Demo Sites
        </h2>
        <div className="space-y-1.5">
          {DEMO_TARGETS.map((demo) => (
            <button
              key={demo.id}
              type="button"
              onClick={() => onLoadDemoTarget(demo.url, demo.name)}
              className="w-full text-left px-2.5 py-2 rounded-md border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{demo.name}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                {demo.summary}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 mt-auto">
        <h2 className="text-xs font-semibold text-slate-500 tracking-tight mb-2">
          Re-Import for Replay
        </h2>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportFile(file);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileUp className="w-3.5 h-3.5 text-slate-500" />
          <span>Import Excel or JSON</span>
        </button>
        <p className="mt-2 text-[11px] text-slate-500 leading-relaxed flex items-start gap-1.5">
          <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <span>Edit exported .xlsx test data and re-import to run consistent regression checks.</span>
        </p>
      </div>
    </aside>
  );
}
