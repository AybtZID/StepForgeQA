import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ACTION_OPTIONS,
  type LocatorStrategy,
  type StepAction,
  type StepExecutionResult,
  type TestStep,
} from '../types/qa.ts';

interface StepEditorPaneProps {
  testCaseId?: string;
  suiteName?: string;
  steps: TestStep[];
  selectedStepId: string | null;
  stepResults: Record<string, StepExecutionResult>;
  activeRunningStepId: string | null;
  onSelectStep: (id: string) => void;
  onAddStep: () => void;
  onClearSteps: () => void;
  onUpdateStep: (id: string, patch: Partial<TestStep>) => void;
  onMoveStep: (id: string, direction: 'up' | 'down') => void;
  onDuplicateStep: (id: string) => void;
  onDeleteStep: (id: string) => void;
  onHighlightLocator: (strategy: LocatorStrategy, locator: string) => void;
}

const STRATEGIES: LocatorStrategy[] = ['testid', 'id', 'name', 'css', 'xpath'];

export function StepEditorPane({
  testCaseId,
  suiteName,
  steps,
  selectedStepId,
  stepResults,
  activeRunningStepId,
  onSelectStep,
  onAddStep,
  onClearSteps,
  onUpdateStep,
  onMoveStep,
  onDuplicateStep,
  onDeleteStep,
  onHighlightLocator,
}: StepEditorPaneProps) {
  const selectedStep = steps.find((s) => s.id === selectedStepId) || steps[0] || null;
  const activeLocatorValue = selectedStep
    ? selectedStep.locators[selectedStep.activeStrategy] || ''
    : '';
  const selectedMeta = selectedStep
    ? ACTION_OPTIONS.find((a) => a.value === selectedStep.action)
    : null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col min-h-[620px] h-[calc(100vh-230px)] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900">Recorded Test Steps</h3>
          <p className="text-[11px] text-slate-500 tabular-nums truncate">
            {testCaseId ? `${testCaseId} · ` : ''}
            {suiteName ? `${suiteName} · ` : ''}
            {steps.filter((s) => s.enabled).length} enabled · {steps.length} total
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAddStep}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Step</span>
          </button>
          {steps.length > 0 && (
            <button
              type="button"
              onClick={onClearSteps}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {steps.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-700">No steps recorded yet</p>
            <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
              Click Open in New Window and toggle Record to capture manual actions, or insert a step below.
            </p>
            <button
              type="button"
              onClick={onAddStep}
              className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Insert First Step</span>
            </button>
          </div>
        ) : (
          steps.map((step, index) => {
            const isSelected = selectedStep?.id === step.id;
            const res = stepResults[step.id];
            const isActiveRun = activeRunningStepId === step.id;
            const locatorStr =
              step.locators[step.activeStrategy] ||
              step.locators.testid ||
              step.locators.id ||
              step.locators.css ||
              step.locators.xpath ||
              '';

            return (
              <div
                key={step.id}
                onClick={() => onSelectStep(step.id)}
                className={`px-3.5 py-2.5 flex items-start gap-2.5 cursor-pointer transition-colors ${
                  isActiveRun
                    ? 'bg-blue-50/70'
                    : isSelected
                    ? 'bg-slate-100/90'
                    : 'hover:bg-slate-50'
                } ${!step.enabled ? 'opacity-50' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={step.enabled}
                  onChange={(e) => {
                    e.stopPropagation();
                    onUpdateStep(step.id, { enabled: e.target.checked });
                  }}
                  aria-label={`Enable step ${index + 1}`}
                  className="mt-1 rounded border-slate-300 text-blue-600 cursor-pointer"
                />

                <span className="mt-0.5 w-5 text-xs font-mono text-slate-400 tabular-nums shrink-0">
                  {index + 1}.
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {step.action} · {step.targetLabel || 'Target'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {res?.status === 'passed' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{res.durationMs}ms</span>
                        </span>
                      )}
                      {res?.status === 'failed' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 tabular-nums">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Fail</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
                    {step.action === 'open' || step.action === 'assertUrl'
                      ? step.value || step.expectedResult
                      : `${step.activeStrategy}: ${locatorStr || '(none)'}`}
                    {step.value && step.action !== 'open' ? ` -> "${step.value}"` : ''}
                  </div>
                  {res?.status === 'failed' && res.errorMessage && (
                    <div className="mt-1 text-[11px] text-red-600 leading-snug">
                      {res.errorMessage}
                    </div>
                  )}
                </div>

                <div
                  className="flex items-center gap-0.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onMoveStep(step.id, 'up')}
                    title="Move up"
                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === steps.length - 1}
                    onClick={() => onMoveStep(step.id, 'down')}
                    title="Move down"
                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateStep(step.id)}
                    title="Duplicate step"
                    className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteStep(step.id)}
                    title="Delete step"
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {selectedStep && (
        <div className="border-t border-slate-200 p-3.5 bg-slate-50/70 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              Adjust Step #{steps.findIndex((s) => s.id === selectedStep.id) + 1}
            </span>
            {selectedMeta?.needsLocator && activeLocatorValue && (
              <button
                type="button"
                onClick={() => onHighlightLocator(selectedStep.activeStrategy, activeLocatorValue)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <Eye className="w-3 h-3" />
                <span>Highlight Element</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Action</label>
              <select
                value={selectedStep.action}
                onChange={(e) => onUpdateStep(selectedStep.id, { action: e.target.value as StepAction })}
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900"
              >
                {ACTION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Target Label</label>
              <input
                type="text"
                value={selectedStep.targetLabel}
                onChange={(e) => onUpdateStep(selectedStep.id, { targetLabel: e.target.value })}
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900"
              />
            </div>
          </div>

          {selectedMeta?.needsLocator && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Strategy</label>
                <select
                  value={selectedStep.activeStrategy}
                  onChange={(e) =>
                    onUpdateStep(selectedStep.id, {
                      activeStrategy: e.target.value as LocatorStrategy,
                    })
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900"
                >
                  {STRATEGIES.map((st) => (
                    <option key={st} value={st}>
                      {st} {selectedStep.locators[st] ? '' : '(empty)'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Locator Value</label>
                <input
                  type="text"
                  value={activeLocatorValue}
                  onChange={(e) =>
                    onUpdateStep(selectedStep.id, {
                      locators: {
                        ...selectedStep.locators,
                        [selectedStep.activeStrategy]: e.target.value,
                      },
                    })
                  }
                  placeholder="e.g. #submit-btn or //button[text()='Save']"
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Test Data / Value</label>
              <input
                type="text"
                value={selectedStep.value}
                onChange={(e) => onUpdateStep(selectedStep.id, { value: e.target.value })}
                placeholder="Input or URL"
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Expected Result</label>
              <input
                type="text"
                value={selectedStep.expectedResult}
                onChange={(e) => onUpdateStep(selectedStep.id, { expectedResult: e.target.value })}
                placeholder="Expected text or behavior"
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Timeout (ms)</label>
              <input
                type="number"
                min={500}
                max={30000}
                step={500}
                value={selectedStep.timeoutMs}
                onChange={(e) =>
                  onUpdateStep(selectedStep.id, {
                    timeoutMs: Math.max(500, Number(e.target.value) || 5000),
                  })
                }
                className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
