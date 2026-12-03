import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import {
  PRESET_LABEL_CONFIGS,
  type LabelConfig,
  type TestRunResult,
  type TestStep,
  type TestSuite,
} from '../types/qa.ts';

interface TestCasesViewProps {
  suite: TestSuite;
  labels: LabelConfig;
  latestRun?: TestRunResult;
  onUpdateLabels: (next: LabelConfig) => void;
  onUpdateStep: (stepId: string, patch: Partial<TestStep>) => void;
  onExportExcel: () => void;
  onExportJson: () => void;
  onImportFile: (file: File) => void;
}

const LABEL_FIELDS: Array<{ key: keyof Omit<LabelConfig, 'presetName'>; title: string }> = [
  { key: 'testCaseId', title: 'Test Case ID Column' },
  { key: 'suiteName', title: 'Suite Name Column' },
  { key: 'stepNumber', title: 'Step Number Column' },
  { key: 'action', title: 'Action Column' },
  { key: 'targetElement', title: 'Target Element Column' },
  { key: 'locatorStrategy', title: 'Locator Strategy Column' },
  { key: 'locatorValue', title: 'Locator Value Column' },
  { key: 'testData', title: 'Test Data Column' },
  { key: 'expectedResult', title: 'Expected Result Column' },
  { key: 'actualResult', title: 'Actual Result Column' },
  { key: 'status', title: 'Status Column' },
  { key: 'durationMs', title: 'Duration Column' },
];

export function TestCasesView({
  suite,
  labels,
  latestRun,
  onUpdateLabels,
  onUpdateStep,
  onExportExcel,
  onExportJson,
  onImportFile,
}: TestCasesViewProps) {
  const [showCustomizer, setShowCustomizer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Test Case Matrix — {suite.name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {suite.testCaseId} · {suite.steps.length} steps · Edit values inline, customize column labels, or export to Excel (.xlsx) for consistent re-runs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCustomizer((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showCustomizer
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Customize Labels</span>
          </button>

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
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Import Excel</span>
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {showCustomizer && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Customizable Test Case & Excel Headers
              </h3>
              <p className="text-xs text-slate-500">
                Header changes apply immediately to both this table and exported Excel sheets.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => onUpdateLabels(PRESET_LABEL_CONFIGS.english)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  labels.presetName === 'english'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Standard English
              </button>
              <button
                type="button"
                onClick={() => onUpdateLabels(PRESET_LABEL_CONFIGS.indonesian)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  labels.presetName === 'indonesian'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bahasa Indonesia QA
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {LABEL_FIELDS.map((field) => (
              <div key={field.key}>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  {field.title}
                </label>
                <input
                  type="text"
                  value={labels[field.key]}
                  onChange={(e) =>
                    onUpdateLabels({
                      ...labels,
                      presetName: 'custom',
                      [field.key]: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.stepNumber}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.testCaseId}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.action}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.targetElement}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.locatorStrategy}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.locatorValue}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.testData}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.expectedResult}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.actualResult}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{labels.status}</th>
                <th className="px-3 py-2.5 whitespace-nowrap text-right">{labels.durationMs}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {suite.steps.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                    No test steps in this suite yet. Record actions in the Recorder tab or import an Excel file.
                  </td>
                </tr>
              ) : (
                suite.steps.map((step, idx) => {
                  const res = latestRun?.stepResults.find((r) => r.stepId === step.id);
                  const locatorVal =
                    step.locators[step.activeStrategy] ||
                    step.locators.testid ||
                    step.locators.id ||
                    step.locators.css ||
                    step.locators.xpath ||
                    '';

                  return (
                    <tr
                      key={step.id}
                      className={`hover:bg-slate-50/70 ${!step.enabled ? 'opacity-50' : ''}`}
                    >
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                        {suite.testCaseId}
                      </td>
                      <td className="px-3 py-2 font-mono font-medium text-slate-800 whitespace-nowrap">
                        {step.action}
                      </td>
                      <td className="px-3 py-2 min-w-[160px]">
                        <input
                          type="text"
                          value={step.targetLabel}
                          onChange={(e) =>
                            onUpdateStep(step.id, { targetLabel: e.target.value })
                          }
                          className="w-full px-2 py-1 text-xs bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-600 focus:bg-white rounded"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {step.activeStrategy}
                      </td>
                      <td className="px-3 py-2 min-w-[200px]">
                        <input
                          type="text"
                          value={locatorVal}
                          onChange={(e) =>
                            onUpdateStep(step.id, {
                              locators: {
                                ...step.locators,
                                [step.activeStrategy]: e.target.value,
                              },
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-600 focus:bg-white rounded"
                        />
                      </td>
                      <td className="px-3 py-2 min-w-[150px]">
                        <input
                          type="text"
                          value={step.value}
                          onChange={(e) =>
                            onUpdateStep(step.id, { value: e.target.value })
                          }
                          placeholder="-"
                          className="w-full px-2 py-1 text-xs bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-600 focus:bg-white rounded"
                        />
                      </td>
                      <td className="px-3 py-2 min-w-[190px]">
                        <input
                          type="text"
                          value={step.expectedResult}
                          onChange={(e) =>
                            onUpdateStep(step.id, { expectedResult: e.target.value })
                          }
                          placeholder="-"
                          className="w-full px-2 py-1 text-xs bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-600 focus:bg-white rounded"
                        />
                      </td>
                      <td className="px-3 py-2 text-slate-600 max-w-[200px] truncate">
                        {res?.errorMessage || res?.actualValue || '—'}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {!step.enabled ? (
                          <span className="text-amber-700 font-medium">Skipped</span>
                        ) : res?.status === 'passed' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Passed</span>
                          </span>
                        ) : res?.status === 'failed' ? (
                          <span className="inline-flex items-center gap-1 text-red-600 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Failed</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                        {res ? `${res.durationMs}` : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
