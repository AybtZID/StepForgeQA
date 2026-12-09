import { useState } from 'react';
import { CheckCircle2, Play, Trash2, XCircle } from 'lucide-react';
import type { TestRunResult } from '../types/qa.ts';

interface RunHistoryViewProps {
  history: TestRunResult[];
  onRerunSuite: (suiteId: string) => void;
  onClearHistory: () => void;
}

export function RunHistoryView({
  history,
  onRerunSuite,
  onClearHistory,
}: RunHistoryViewProps) {
  const [selectedRunId, setSelectedRunId] = useState<string | null>(history[0]?.id ?? null);
  const activeRun = history.find((h) => h.id === selectedRunId) || history[0] || null;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Automated Execution History
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Consistent replay logs stored locally across runs so you can verify regression stability.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-600 bg-white border border-slate-300 hover:border-red-200 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <p className="text-sm font-semibold text-slate-800">No automated runs recorded yet</p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Click Run Automation in the top bar to execute your active test suite against the live viewport and log per-step timing and assertions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              Recent Runs ({history.length})
            </div>
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {history.map((run) => {
                const isSelected = activeRun?.id === run.id;
                const total = run.passedCount + run.failedCount;
                const passRate = total > 0 ? Math.round((run.passedCount / total) * 100) : 0;

                return (
                  <div
                    key={run.id}
                    onClick={() => setSelectedRunId(run.id)}
                    className={`p-3.5 cursor-pointer transition-colors ${
                      isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {run.suiteName}
                      </span>
                      {run.status === 'passed' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Passed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 shrink-0">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Failed</span>
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 flex items-center gap-1.5 tabular-nums">
                      <span>{run.testCaseId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{run.headless ? 'Headless' : 'Window'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{passRate}% pass ({run.passedCount}/{total})</span>
                      <span aria-hidden="true">·</span>
                      <span>{run.durationMs}ms</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                      {new Date(run.startedAt).toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            {activeRun && (
              <>
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {activeRun.suiteName} ({activeRun.testCaseId})
                    </h3>
                    <p className="text-xs text-slate-500 font-mono truncate">
                      {activeRun.headless ? 'Headless' : 'Window'} · {activeRun.targetUrl} · {activeRun.durationMs}ms total
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRerunSuite(activeRun.suiteId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Re-run Suite</span>
                  </button>
                </div>

                <div className="overflow-x-auto max-h-[490px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50/50">
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Action</th>
                        <th className="px-3 py-2">Target</th>
                        <th className="px-3 py-2">Actual / Outcome</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeRun.stepResults.map((sr) => (
                        <tr key={sr.stepId} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 font-mono tabular-nums text-slate-500">
                            {sr.order}
                          </td>
                          <td className="px-3 py-2 font-mono font-medium text-slate-800">
                            {sr.action}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{sr.targetLabel}</td>
                          <td className="px-3 py-2 text-slate-600 max-w-[240px]">
                            {sr.errorMessage ? (
                              <span className="text-red-600">{sr.errorMessage}</span>
                            ) : (
                              sr.actualValue || 'OK'
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {sr.status === 'passed' ? (
                              <span className="text-emerald-700 font-medium">Passed</span>
                            ) : sr.status === 'failed' ? (
                              <span className="text-red-600 font-medium">Failed</span>
                            ) : (
                              <span className="text-amber-700 font-medium">Skipped</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">
                            {sr.durationMs}ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
