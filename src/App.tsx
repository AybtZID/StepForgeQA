import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, FileUp, RotateCcw } from 'lucide-react';
import { LiveBrowserPane } from './components/LiveBrowserPane.tsx';
import { RunHistoryView } from './components/RunHistoryView.tsx';
import { SeleniumCodeView } from './components/SeleniumCodeView.tsx';
import { StepEditorPane } from './components/StepEditorPane.tsx';
import { SuiteSidebar } from './components/SuiteSidebar.tsx';
import { TestCasesView } from './components/TestCasesView.tsx';
import { TopBar, type WorkspaceTab } from './components/TopBar.tsx';
import { exportSuiteToExcel, importSuiteFromExcel } from './lib/excelEngine.ts';
import {
  createStarterSuites,
  exportSuiteToJson,
  importSuiteFromJson,
  loadActiveSuiteId,
  loadLabelConfig,
  loadRunHistory,
  loadSuites,
  saveActiveSuiteId,
  saveLabelConfig,
  saveRunHistory,
  saveSuites,
} from './lib/storage.ts';
import type {
  BrowserMode,
  LabelConfig,
  LocatorStrategy,
  StepExecutionResult,
  TestRunResult,
  TestStep,
  TestSuite,
} from './types/qa.ts';

const BRIDGE_CHANNEL = 'stepforge-qa';

function toFrameSrc(targetUrl: string): string {
  const trimmed = targetUrl.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return `/api/proxy?url=${encodeURIComponent(trimmed)}`;
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [suites, setSuites] = useState<TestSuite[]>(() => loadSuites());
  const [activeSuiteId, setActiveSuiteId] = useState<string>(() =>
    loadActiveSuiteId(loadSuites())
  );
  const [labelConfig, setLabelConfig] = useState<LabelConfig>(() => loadLabelConfig());
  const [runHistory, setRunHistory] = useState<TestRunResult[]>(() => loadRunHistory());

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('recorder');
  const [browserMode, setBrowserMode] = useState<BrowserMode>('idle');
  const [playbackDelayMs, setPlaybackDelayMs] = useState<number>(400);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [activeRunningStepId, setActiveRunningStepId] = useState<string | null>(null);
  const [runningStepLabel, setRunningStepLabel] = useState<string | null>(null);
  const [stepResultsBySuite, setStepResultsBySuite] = useState<
    Record<string, Record<string, StepExecutionResult>>
  >({});
  const [bridgeConnected, setBridgeConnected] = useState<boolean>(false);
  const [frameKey, setFrameKey] = useState<number>(0);
  const [frameLoadUrl, setFrameLoadUrl] = useState<string>('');
  const [displayUrl, setDisplayUrl] = useState<string>('');
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const pendingStepResolvers = useRef<Map<string, (res: StepExecutionResult) => void>>(new Map());
  const bridgeReadyResolvers = useRef<Array<() => void>>([]);
  const stopRunFlag = useRef<boolean>(false);
  const browserModeRef = useRef<BrowserMode>(browserMode);

  useEffect(() => {
    browserModeRef.current = browserMode;
  }, [browserMode]);

  const activeSuite = useMemo(
    () => suites.find((s) => s.id === activeSuiteId) || suites[0],
    [suites, activeSuiteId]
  );

  // Sync frameLoadUrl & displayUrl when switching active suite
  useEffect(() => {
    if (activeSuite) {
      setFrameLoadUrl(activeSuite.targetUrl);
      setDisplayUrl(activeSuite.targetUrl);
      setSelectedStepId(activeSuite.steps[0]?.id ?? null);
      setBridgeConnected(false);
    }
  }, [activeSuiteId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    saveSuites(suites);
  }, [suites]);

  useEffect(() => {
    if (activeSuiteId) saveActiveSuiteId(activeSuiteId);
  }, [activeSuiteId]);

  useEffect(() => {
    saveLabelConfig(labelConfig);
  }, [labelConfig]);

  useEffect(() => {
    saveRunHistory(runHistory);
  }, [runHistory]);

  const showNotice = useCallback((kind: 'info' | 'error', text: string) => {
    setNotice({ kind, text });
    setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  }, []);

  const postToBridge = useCallback((payload: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ channel: BRIDGE_CHANNEL, ...payload }, '*');
  }, []);

  const updateSuite = useCallback(
    (suiteId: string, updater: (s: TestSuite) => TestSuite) => {
      setSuites((prev) =>
        prev.map((s) =>
          s.id === suiteId ? { ...updater(s), updatedAt: new Date().toISOString() } : s
        )
      );
    },
    []
  );

  // Listen to messages from the iframe recorder/replayer bridge
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data;
      if (!data || data.channel !== BRIDGE_CHANNEL) return;

      if (data.type === 'URL_CHANGED' && typeof data.url === 'string') {
        setDisplayUrl(data.url);
        return;
      }

      if (data.type === 'BRIDGE_READY') {
        setBridgeConnected(true);
        if (typeof data.url === 'string' && data.url) {
          setDisplayUrl(data.url);
        }
        postToBridge({ type: 'SET_MODE', mode: browserModeRef.current });
        const waiters = bridgeReadyResolvers.current.splice(0);
        waiters.forEach((resolve) => resolve());
        return;
      }

      if (data.type === 'RECORDED_ACTION' || data.type === 'ASSERT_CAPTURED') {
        if (!activeSuite) return;
        const newStep: TestStep = {
          id: makeId('step'),
          order: activeSuite.steps.length + 1,
          enabled: true,
          action: data.action,
          targetLabel: data.targetLabel || 'Element',
          activeStrategy: data.activeStrategy || 'css',
          locators: data.locators || {},
          value: String(data.value ?? ''),
          expectedResult: String(data.expectedResult ?? ''),
          timeoutMs: 5000,
        };

        updateSuite(activeSuite.id, (s) => {
          const nextSteps = [...s.steps, newStep].map((st, idx) => ({
            ...st,
            order: idx + 1,
          }));
          return { ...s, steps: nextSteps };
        });
        setSelectedStepId(newStep.id);

        if (data.type === 'ASSERT_CAPTURED') {
          setBrowserMode('idle');
          postToBridge({ type: 'SET_MODE', mode: 'idle' });
          showNotice('info', `Added ${newStep.action} check for "${newStep.targetLabel}".`);
        }
        return;
      }

      if (data.type === 'STEP_RESULT' && data.requestId) {
        const resolver = pendingStepResolvers.current.get(data.requestId);
        if (resolver) {
          pendingStepResolvers.current.delete(data.requestId);
          resolver({
            stepId: '',
            order: 0,
            action: 'click',
            targetLabel: '',
            status: data.status === 'passed' ? 'passed' : 'failed',
            actualValue: String(data.actualValue ?? ''),
            errorMessage: data.errorMessage ? String(data.errorMessage) : undefined,
            durationMs: Number(data.durationMs) || 0,
          });
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeSuite, postToBridge, showNotice, updateSuite]);

  const navigateTargetUrl = useCallback(
    (nextUrl: string) => {
      if (!activeSuite) return;
      setBridgeConnected(false);
      setFrameLoadUrl(nextUrl);
      setDisplayUrl(nextUrl);
      setFrameKey((k) => k + 1);
      updateSuite(activeSuite.id, (s) => ({ ...s, targetUrl: nextUrl }));

      if (browserMode === 'record') {
        const openStep: TestStep = {
          id: makeId('step'),
          order: activeSuite.steps.length + 1,
          enabled: true,
          action: 'open',
          targetLabel: 'Navigate URL',
          activeStrategy: 'css',
          locators: { css: 'body' },
          value: nextUrl,
          expectedResult: `Page ${nextUrl} loads`,
          timeoutMs: 5000,
        };
        updateSuite(activeSuite.id, (s) => ({
          ...s,
          targetUrl: nextUrl,
          steps: [...s.steps, openStep].map((st, idx) => ({ ...st, order: idx + 1 })),
        }));
      }
    },
    [activeSuite, browserMode, updateSuite]
  );

  const handleToggleRecord = () => {
    const nextMode: BrowserMode = browserMode === 'record' ? 'idle' : 'record';
    setBrowserMode(nextMode);
    postToBridge({ type: 'SET_MODE', mode: nextMode });

    if (nextMode === 'record' && activeSuite && activeSuite.steps.length === 0) {
      const openStep: TestStep = {
        id: makeId('step'),
        order: 1,
        enabled: true,
        action: 'open',
        targetLabel: 'Start Page',
        activeStrategy: 'css',
        locators: { css: 'body' },
        value: displayUrl || activeSuite.targetUrl,
        expectedResult: 'Target website loads',
        timeoutMs: 5000,
      };
      updateSuite(activeSuite.id, (s) => ({ ...s, steps: [openStep] }));
      setSelectedStepId(openStep.id);
    }
  };

  const handleToggleAssertSpy = () => {
    const nextMode: BrowserMode = browserMode === 'assert' ? 'idle' : 'assert';
    setBrowserMode(nextMode);
    postToBridge({ type: 'SET_MODE', mode: nextMode });
  };

  const waitForBridgeReady = (timeoutMs = 10000): Promise<void> => {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Target page bridge did not respond before timeout.'));
      }, timeoutMs);

      bridgeReadyResolvers.current.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  };

  const executeStepInBridge = (step: TestStep): Promise<StepExecutionResult> => {
    return new Promise((resolve) => {
      const requestId = makeId('req');
      const timer = setTimeout(() => {
        pendingStepResolvers.current.delete(requestId);
        resolve({
          stepId: step.id,
          order: step.order,
          action: step.action,
          targetLabel: step.targetLabel,
          status: 'failed',
          actualValue: '',
          errorMessage: `Timed out after ${(step.timeoutMs || 5000) + 1500}ms`,
          durationMs: step.timeoutMs || 5000,
        });
      }, (step.timeoutMs || 5000) + 1500);

      pendingStepResolvers.current.set(requestId, (result) => {
        clearTimeout(timer);
        resolve({
          ...result,
          stepId: step.id,
          order: step.order,
          action: step.action,
          targetLabel: step.targetLabel,
        });
      });

      postToBridge({
        type: 'EXECUTE_STEP',
        requestId,
        step,
      });
    });
  };

  const runSuiteAutomation = async (suiteToRun: TestSuite) => {
    if (!suiteToRun.steps.length) {
      showNotice('error', 'Add or record at least one step before running.');
      return;
    }

    stopRunFlag.current = false;
    setActiveTab('recorder');
    setBrowserMode('replay');
    postToBridge({ type: 'SET_MODE', mode: 'replay' });
    setStepResultsBySuite((prev) => ({ ...prev, [suiteToRun.id]: {} }));

    const startedAt = new Date().toISOString();
    const runT0 = performance.now();
    const stepResults: StepExecutionResult[] = [];

    const firstOpen = suiteToRun.steps.find((s) => s.enabled && s.action === 'open' && s.value);
    const initialUrl = firstOpen?.value || suiteToRun.targetUrl;

    setRunningStepLabel(`Loading ${initialUrl}...`);
    const readyPromise = waitForBridgeReady(12000);
    setBridgeConnected(false);
    setFrameLoadUrl(initialUrl);
    setDisplayUrl(initialUrl);
    setFrameKey((k) => k + 1);

    try {
      await readyPromise;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load target page.';
      showNotice('error', msg);
      setBrowserMode('idle');
      setRunningStepLabel(null);
      return;
    }

    for (let i = 0; i < suiteToRun.steps.length; i += 1) {
      if (stopRunFlag.current) break;
      const step = suiteToRun.steps[i];

      if (!step.enabled) {
        const skippedRes: StepExecutionResult = {
          stepId: step.id,
          order: i + 1,
          action: step.action,
          targetLabel: step.targetLabel,
          status: 'skipped',
          actualValue: 'Disabled step',
          durationMs: 0,
        };
        stepResults.push(skippedRes);
        continue;
      }

      setActiveRunningStepId(step.id);
      setRunningStepLabel(`Step ${i + 1} of ${suiteToRun.steps.length}: ${step.action} (${step.targetLabel})`);

      let result: StepExecutionResult;

      if (step.action === 'open') {
        const openT0 = performance.now();
        const nextUrl = step.value || suiteToRun.targetUrl;
        if (step.id !== firstOpen?.id) {
          const nextReady = waitForBridgeReady(12000);
          setBridgeConnected(false);
          setFrameLoadUrl(nextUrl);
          setDisplayUrl(nextUrl);
          setFrameKey((k) => k + 1);
          try {
            await nextReady;
            result = {
              stepId: step.id,
              order: i + 1,
              action: step.action,
              targetLabel: step.targetLabel,
              status: 'passed',
              actualValue: `Opened ${nextUrl}`,
              durationMs: Math.round(performance.now() - openT0),
            };
          } catch (err) {
            result = {
              stepId: step.id,
              order: i + 1,
              action: step.action,
              targetLabel: step.targetLabel,
              status: 'failed',
              actualValue: '',
              errorMessage: err instanceof Error ? err.message : 'Navigation failed',
              durationMs: Math.round(performance.now() - openT0),
            };
          }
        } else {
          result = {
            stepId: step.id,
            order: i + 1,
            action: step.action,
            targetLabel: step.targetLabel,
            status: 'passed',
            actualValue: `Opened ${nextUrl}`,
            durationMs: 12,
          };
        }
      } else {
        result = await executeStepInBridge(step);
        result.order = i + 1;
      }

      stepResults.push(result);
      setStepResultsBySuite((prev) => ({
        ...prev,
        [suiteToRun.id]: {
          ...(prev[suiteToRun.id] || {}),
          [step.id]: result,
        },
      }));

      await new Promise((r) => setTimeout(r, playbackDelayMs));
    }

    const finishedAt = new Date().toISOString();
    const passedCount = stepResults.filter((r) => r.status === 'passed').length;
    const failedCount = stepResults.filter((r) => r.status === 'failed').length;
    const skippedCount = stepResults.filter((r) => r.status === 'skipped').length;
    const overallStatus = failedCount === 0 && !stopRunFlag.current ? 'passed' : 'failed';

    const runRecord: TestRunResult = {
      id: makeId('run'),
      suiteId: suiteToRun.id,
      suiteName: suiteToRun.name,
      testCaseId: suiteToRun.testCaseId,
      targetUrl: suiteToRun.targetUrl,
      startedAt,
      finishedAt,
      durationMs: Math.round(performance.now() - runT0),
      status: overallStatus,
      passedCount,
      failedCount,
      skippedCount,
      stepResults,
    };

    setRunHistory((prev) => [runRecord, ...prev]);
    setActiveRunningStepId(null);
    setRunningStepLabel(null);
    setBrowserMode('idle');
    postToBridge({ type: 'SET_MODE', mode: 'idle' });

    if (overallStatus === 'passed') {
      showNotice('info', `Run completed: ${passedCount}/${passedCount + failedCount} steps passed.`);
    } else {
      showNotice('error', `Run finished with ${failedCount} failed step(s).`);
    }
  };

  const handleRunOrStop = () => {
    if (browserMode === 'replay') {
      stopRunFlag.current = true;
      setBrowserMode('idle');
      setRunningStepLabel(null);
      setActiveRunningStepId(null);
      postToBridge({ type: 'SET_MODE', mode: 'idle' });
      return;
    }
    if (activeSuite) {
      void runSuiteAutomation(activeSuite);
    }
  };

  const handleCreateSuite = () => {
    const now = new Date().toISOString();
    const num = suites.length + 101;
    const created: TestSuite = {
      id: makeId('suite'),
      testCaseId: `TC-${num}`,
      name: `Custom Web Test ${suites.length + 1}`,
      targetUrl: '/demo/store',
      description: 'Manually recorded website verification flow.',
      createdAt: now,
      updatedAt: now,
      steps: [],
    };
    setSuites((prev) => [created, ...prev]);
    setActiveSuiteId(created.id);
    setActiveTab('recorder');
  };

  const handleDeleteSuite = (id: string) => {
    setSuites((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeSuiteId === id && next[0]) {
        setActiveSuiteId(next[0].id);
      }
      return next;
    });
  };

  const handleImportFile = async (file: File) => {
    try {
      const lower = file.name.toLowerCase();
      const imported = lower.endsWith('.json')
        ? await importSuiteFromJson(file)
        : await importSuiteFromExcel(file, labelConfig);

      setSuites((prev) => [imported, ...prev]);
      setActiveSuiteId(imported.id);
      setActiveTab('testcases');
      showNotice('info', `Imported "${imported.name}" (${imported.steps.length} steps). Ready to run.`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to import file.');
    }
  };

  const handleUpdateStep = (stepId: string, patch: Partial<TestStep>) => {
    if (!activeSuite) return;
    updateSuite(activeSuite.id, (s) => ({
      ...s,
      steps: s.steps.map((st) => (st.id === stepId ? { ...st, ...patch } : st)),
    }));
  };

  const handleAddStep = () => {
    if (!activeSuite) return;
    const step: TestStep = {
      id: makeId('step'),
      order: activeSuite.steps.length + 1,
      enabled: true,
      action: 'click',
      targetLabel: 'New Target',
      activeStrategy: 'css',
      locators: { css: 'button' },
      value: '',
      expectedResult: 'Action completes',
      timeoutMs: 5000,
    };
    updateSuite(activeSuite.id, (s) => ({
      ...s,
      steps: [...s.steps, step].map((st, idx) => ({ ...st, order: idx + 1 })),
    }));
    setSelectedStepId(step.id);
  };

  const handleMoveStep = (stepId: string, direction: 'up' | 'down') => {
    if (!activeSuite) return;
    updateSuite(activeSuite.id, (s) => {
      const idx = s.steps.findIndex((st) => st.id === stepId);
      if (idx === -1) return s;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= s.steps.length) return s;
      const next = [...s.steps];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return {
        ...s,
        steps: next.map((st, i) => ({ ...st, order: i + 1 })),
      };
    });
  };

  const handleDuplicateStep = (stepId: string) => {
    if (!activeSuite) return;
    updateSuite(activeSuite.id, (s) => {
      const idx = s.steps.findIndex((st) => st.id === stepId);
      if (idx === -1) return s;
      const copy: TestStep = {
        ...s.steps[idx],
        id: makeId('step'),
        locators: { ...s.steps[idx].locators },
      };
      const next = [...s.steps];
      next.splice(idx + 1, 0, copy);
      return {
        ...s,
        steps: next.map((st, i) => ({ ...st, order: i + 1 })),
      };
    });
  };

  const handleDeleteStep = (stepId: string) => {
    if (!activeSuite) return;
    updateSuite(activeSuite.id, (s) => {
      const next = s.steps
        .filter((st) => st.id !== stepId)
        .map((st, i) => ({ ...st, order: i + 1 }));
      return { ...s, steps: next };
    });
    if (selectedStepId === stepId) {
      setSelectedStepId(null);
    }
  };

  const handleHighlightLocator = (strategy: LocatorStrategy, locator: string) => {
    postToBridge({ type: 'HIGHLIGHT_LOCATOR', strategy, locator });
  };

  const handleResetDemoSuites = () => {
    const fresh = createStarterSuites();
    setSuites(fresh);
    setActiveSuiteId(fresh[0].id);
    showNotice('info', 'Restored default starter test suites.');
  };

  const latestSuiteRun = activeSuite
    ? runHistory.find((r) => r.suiteId === activeSuite.id)
    : undefined;

  const iframeSrc = toFrameSrc(frameLoadUrl || activeSuite?.targetUrl || '/demo/store');

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isRunning={browserMode === 'replay'}
        canRun={Boolean(activeSuite && activeSuite.steps.length > 0)}
        onRunOrStop={handleRunOrStop}
      />

      <div className="flex-1 flex min-h-0">
        <SuiteSidebar
          suites={suites}
          activeSuiteId={activeSuite?.id || ''}
          runHistory={runHistory}
          onSelectSuite={(id) => {
            if (browserMode === 'replay') return;
            setBrowserMode('idle');
            setActiveSuiteId(id);
          }}
          onCreateSuite={handleCreateSuite}
          onDeleteSuite={handleDeleteSuite}
          onLoadDemoTarget={(url) => {
            setActiveTab('recorder');
            navigateTargetUrl(url);
          }}
          onImportFile={handleImportFile}
        />

        <main className="flex-1 min-w-0 p-5 overflow-y-auto space-y-4">
          {notice && (
            <div
              role="status"
              className={`px-4 py-2.5 rounded-md border text-xs font-medium flex items-center justify-between ${
                notice.kind === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-xs underline ml-4 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeSuite && activeTab === 'recorder' && (
            <>
              <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                  <input
                    type="text"
                    value={activeSuite.testCaseId}
                    onChange={(e) =>
                      updateSuite(activeSuite.id, (s) => ({ ...s, testCaseId: e.target.value }))
                    }
                    aria-label="Test Case ID"
                    className="w-24 px-2.5 py-1 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded text-slate-800"
                  />
                  <input
                    type="text"
                    value={activeSuite.name}
                    onChange={(e) =>
                      updateSuite(activeSuite.id, (s) => ({ ...s, name: e.target.value }))
                    }
                    aria-label="Test Suite Name"
                    className="flex-1 min-w-[200px] px-2.5 py-1 text-sm font-semibold bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-600 focus:bg-white rounded text-slate-900"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportSuiteToExcel(activeSuite, labelConfig, latestSuiteRun)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Export Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportSuiteToJson(activeSuite)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5 text-slate-500" />
                    <span>Save JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDemoSuites}
                    title="Restore starter suites"
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-7">
                  <LiveBrowserPane
                    iframeRef={iframeRef}
                    frameKey={frameKey}
                    targetUrl={displayUrl || activeSuite.targetUrl}
                    iframeSrc={iframeSrc}
                    mode={browserMode}
                    playbackDelayMs={playbackDelayMs}
                    runningStepLabel={runningStepLabel}
                    bridgeConnected={bridgeConnected}
                    onNavigateUrl={navigateTargetUrl}
                    onToggleRecord={handleToggleRecord}
                    onToggleAssertSpy={handleToggleAssertSpy}
                    onChangePlaybackDelay={setPlaybackDelayMs}
                    onReloadFrame={() => {
                      setBridgeConnected(false);
                      setFrameKey((k) => k + 1);
                    }}
                  />
                </div>

                <div className="lg:col-span-5">
                  <StepEditorPane
                    steps={activeSuite.steps}
                    selectedStepId={selectedStepId}
                    stepResults={stepResultsBySuite[activeSuite.id] || {}}
                    activeRunningStepId={activeRunningStepId}
                    onSelectStep={setSelectedStepId}
                    onAddStep={handleAddStep}
                    onClearSteps={() =>
                      updateSuite(activeSuite.id, (s) => ({ ...s, steps: [] }))
                    }
                    onUpdateStep={handleUpdateStep}
                    onMoveStep={handleMoveStep}
                    onDuplicateStep={handleDuplicateStep}
                    onDeleteStep={handleDeleteStep}
                    onHighlightLocator={handleHighlightLocator}
                  />
                </div>
              </div>
            </>
          )}

          {activeSuite && activeTab === 'testcases' && (
            <TestCasesView
              suite={activeSuite}
              labels={labelConfig}
              latestRun={latestSuiteRun}
              onUpdateLabels={setLabelConfig}
              onUpdateStep={handleUpdateStep}
              onExportExcel={() => exportSuiteToExcel(activeSuite, labelConfig, latestSuiteRun)}
              onExportJson={() => exportSuiteToJson(activeSuite)}
              onImportFile={handleImportFile}
            />
          )}

          {activeSuite && activeTab === 'selenium' && (
            <SeleniumCodeView suite={activeSuite} />
          )}

          {activeTab === 'history' && (
            <RunHistoryView
              history={runHistory}
              onRerunSuite={(suiteId) => {
                const found = suites.find((s) => s.id === suiteId);
                if (found) {
                  setActiveSuiteId(found.id);
                  void runSuiteAutomation(found);
                } else {
                  showNotice('error', 'Original suite no longer exists.');
                }
              }}
              onClearHistory={() => setRunHistory([])}
            />
          )}
        </main>
      </div>
    </div>
  );
}
