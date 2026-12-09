import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RunHistoryView } from './components/RunHistoryView.tsx';
import { SeleniumCodeView } from './components/SeleniumCodeView.tsx';
import { StepEditorPane } from './components/StepEditorPane.tsx';
import { TestCasesView } from './components/TestCasesView.tsx';
import { TopBar, type WorkspaceTab } from './components/TopBar.tsx';
import { WorkspaceToolbar } from './components/WorkspaceToolbar.tsx';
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

type BridgeTargetKind = 'record' | 'runner' | 'headless';

function toProxySrc(targetUrl: string, targetKind: BridgeTargetKind): string {
  const trimmed = targetUrl.trim();
  const normalized =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
  return `/api/proxy?url=${encodeURIComponent(normalized)}&sf_target=${targetKind}`;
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
  const [headless, setHeadless] = useState<boolean>(false);
  const playbackDelayMs = 400;
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [activeRunningStepId, setActiveRunningStepId] = useState<string | null>(null);
  const [runningStepLabel, setRunningStepLabel] = useState<string | null>(null);
  const [stepResultsBySuite, setStepResultsBySuite] = useState<
    Record<string, Record<string, StepExecutionResult>>
  >({});

  const [windowConnected, setWindowConnected] = useState<boolean>(false);
  const [displayUrl, setDisplayUrl] = useState<string>('');
  const [headlessFrameUrl, setHeadlessFrameUrl] = useState<string | null>(null);
  const [headlessFrameKey, setHeadlessFrameKey] = useState<number>(0);
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  const headlessIframeRef = useRef<HTMLIFrameElement | null>(null);
  const runAnchorFallbackRef = useRef<HTMLAnchorElement | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const bridgeWindowRefs = useRef<{ record: Window | null; runner: Window | null }>({
    record: null,
    runner: null,
  });
  const pendingStepResolvers = useRef<Map<string, (res: StepExecutionResult) => void>>(new Map());
  const bridgeReadyResolvers = useRef<
    Array<{ targetKind: BridgeTargetKind; resolve: () => void }>
  >([]);
  const navigatingPendingRef = useRef<{ record: boolean; runner: boolean; headless: boolean }>({
    record: false,
    runner: false,
    headless: false,
  });
  const stopRunFlag = useRef<boolean>(false);
  const browserModeRef = useRef<BrowserMode>(browserMode);
  const displayUrlRef = useRef<string>(displayUrl);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    browserModeRef.current = browserMode;
  }, [browserMode]);

  useEffect(() => {
    displayUrlRef.current = displayUrl;
  }, [displayUrl]);

  const activeSuite = useMemo(
    () => suites.find((s) => s.id === activeSuiteId) || suites[0],
    [suites, activeSuiteId]
  );
  const activeSuiteRef = useRef<TestSuite | undefined>(activeSuite);

  useEffect(() => {
    activeSuiteRef.current = activeSuite;
  }, [activeSuite]);

  useEffect(() => {
    if (activeSuite) {
      setDisplayUrl(activeSuite.targetUrl);
      setSelectedStepId(activeSuite.steps[0]?.id ?? null);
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
    }, 4500);
  }, []);

  const postToBridge = useCallback(
    (payload: Record<string, unknown>, targetKind: BridgeTargetKind = 'record') => {
      const msg = { channel: BRIDGE_CHANNEL, targetKind, ...payload };
      if (targetKind === 'headless') {
        const win = headlessIframeRef.current?.contentWindow;
        if (win) {
          win.postMessage(msg, window.location.origin);
        }
        return;
      }
      const directWin = bridgeWindowRefs.current[targetKind];
      if (directWin && !directWin.closed) {
        try {
          directWin.postMessage(msg, window.location.origin);
        } catch {
          // ignore cross-origin post error during navigation
        }
      }
      if (bcRef.current) {
        bcRef.current.postMessage(msg);
      }
    },
    []
  );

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

  // Keep Recorder window floating bar step count synchronized with active suite
  useEffect(() => {
    if (windowConnected && activeSuite) {
      postToBridge({ type: 'SET_COUNT', count: activeSuite.steps.length }, 'record');
    }
  }, [windowConnected, activeSuite?.id, activeSuite?.steps.length, postToBridge]);

  // Listen to bridge messages via window.message (direct WindowProxy, bypasses Chrome storage partitioning) and BroadcastChannel
  useEffect(() => {
    const handleBridgeData = (data: Record<string, unknown>, sourceWin?: MessageEventSource | null) => {
      if (!data || data.channel !== BRIDGE_CHANNEL) return;
      const msgKind: BridgeTargetKind =
        data.targetKind === 'headless'
          ? 'headless'
          : data.targetKind === 'runner'
          ? 'runner'
          : 'record';

      if (msgKind !== 'headless' && sourceWin && typeof (sourceWin as Window).postMessage === 'function') {
        bridgeWindowRefs.current[msgKind] = sourceWin as Window;
      }

      if (typeof data.msgId === 'string') {
        if (seenMsgIdsRef.current.has(data.msgId)) return;
        seenMsgIdsRef.current.add(data.msgId);
        if (seenMsgIdsRef.current.size > 200) {
          const first = seenMsgIdsRef.current.values().next().value;
          if (first) seenMsgIdsRef.current.delete(first);
        }
      }

      if (data.type === 'URL_CHANGED' && typeof data.url === 'string') {
        if (msgKind === 'record') {
          setDisplayUrl(data.url);
        }
        return;
      }

      if (data.type === 'PAGE_NAVIGATING') {
        navigatingPendingRef.current[msgKind] = true;
        return;
      }

      if (data.type === 'MODE_SYNC' && typeof data.mode === 'string') {
        if (msgKind === 'record') {
          const syncedMode = data.mode as BrowserMode;
          browserModeRef.current = syncedMode;
          setBrowserMode(syncedMode);

          const currentSuite = activeSuiteRef.current;
          if (syncedMode === 'record' && currentSuite && currentSuite.steps.length === 0) {
            const startUrl = displayUrlRef.current || currentSuite.targetUrl;
            const openStep: TestStep = {
              id: makeId('step'),
              order: 1,
              enabled: true,
              action: 'open',
              targetLabel: 'Start Page',
              activeStrategy: 'css',
              locators: { css: 'body' },
              value: startUrl,
              expectedResult: 'Target website loads',
              timeoutMs: 8000,
            };
            activeSuiteRef.current = { ...currentSuite, steps: [openStep] };
            updateSuite(currentSuite.id, (s) => ({ ...s, steps: [openStep] }));
            setSelectedStepId(openStep.id);
          }
        }
        return;
      }

      if (data.type === 'BRIDGE_READY') {
        navigatingPendingRef.current[msgKind] = false;
        if (msgKind === 'record') {
          setWindowConnected(true);
          if (typeof data.url === 'string' && data.url) {
            setDisplayUrl(data.url);
          }
          const recMode =
            browserModeRef.current === 'record' || browserModeRef.current === 'assert'
              ? browserModeRef.current
              : typeof data.mode === 'string' && (data.mode === 'record' || data.mode === 'assert')
              ? (data.mode as BrowserMode)
              : 'idle';
          if (browserModeRef.current !== 'replay' && recMode !== browserModeRef.current) {
            browserModeRef.current = recMode;
            setBrowserMode(recMode);
          }
          postToBridge({ type: 'SET_MODE', mode: recMode }, 'record');
          if (activeSuiteRef.current) {
            postToBridge({ type: 'SET_COUNT', count: activeSuiteRef.current.steps.length }, 'record');
          }
        } else if (msgKind === 'runner' || msgKind === 'headless') {
          if (browserModeRef.current === 'replay') {
            postToBridge({ type: 'SET_MODE', mode: 'replay' }, msgKind);
          }
        }
        const remaining: typeof bridgeReadyResolvers.current = [];
        for (const waiter of bridgeReadyResolvers.current) {
          if (waiter.targetKind === msgKind) {
            waiter.resolve();
          } else {
            remaining.push(waiter);
          }
        }
        bridgeReadyResolvers.current = remaining;
        return;
      }

      if ((data.type === 'RECORDED_ACTION' || data.type === 'ASSERT_CAPTURED') && msgKind === 'record') {
        const currentSuite = activeSuiteRef.current;
        if (!currentSuite) return;
        const newStep: TestStep = {
          id: makeId('step'),
          order: currentSuite.steps.length + 1,
          enabled: true,
          action: data.action as TestStep['action'],
          targetLabel: String(data.targetLabel || 'Element'),
          activeStrategy: (data.activeStrategy as LocatorStrategy) || 'css',
          locators: (data.locators as TestStep['locators']) || {},
          value: String(data.value ?? ''),
          expectedResult: String(data.expectedResult ?? ''),
          timeoutMs: 5000,
        };

        const optimisticSteps = [...currentSuite.steps, newStep].map((st, idx) => ({
          ...st,
          order: idx + 1,
        }));
        activeSuiteRef.current = { ...currentSuite, steps: optimisticSteps };

        updateSuite(currentSuite.id, (s) => {
          const nextSteps = [...s.steps, newStep].map((st, idx) => ({
            ...st,
            order: idx + 1,
          }));
          return { ...s, steps: nextSteps };
        });
        setSelectedStepId(newStep.id);

        if (data.type === 'ASSERT_CAPTURED') {
          showNotice('info', `Added ${newStep.action} check for "${newStep.targetLabel}".`);
        }
        return;
      }

      if (data.type === 'STEP_RESULT' && typeof data.requestId === 'string') {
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
            navigated: Boolean(data.navigated),
          });
        }
      }
    };

    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BRIDGE_CHANNEL) : null;
    bcRef.current = bc;
    if (bc) {
      bc.onmessage = (event: MessageEvent) => {
        if (event.origin && event.origin !== window.location.origin) return;
        handleBridgeData(event.data as Record<string, unknown>, event.source);
      };
    }

    const onWindowMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      handleBridgeData(event.data as Record<string, unknown>, event.source);
    };

    window.addEventListener('message', onWindowMessage);
    return () => {
      window.removeEventListener('message', onWindowMessage);
      if (bc) bc.close();
      bcRef.current = null;
    };
  }, [postToBridge, showNotice, updateSuite]);

  const handleLaunchWindow = (url: string) => {
    if (!activeSuite) return;
    setWindowConnected(false);
    setDisplayUrl(url);
    updateSuite(activeSuite.id, (s) => ({ ...s, targetUrl: url }));

    if (browserModeRef.current === 'record') {
      const openStep: TestStep = {
        id: makeId('step'),
        order: activeSuite.steps.length + 1,
        enabled: true,
        action: 'open',
        targetLabel: 'Open URL',
        activeStrategy: 'css',
        locators: { css: 'body' },
        value: url,
        expectedResult: `Page ${url} loads`,
        timeoutMs: 8000,
      };
      updateSuite(activeSuite.id, (s) => ({
        ...s,
        targetUrl: url,
        steps: [...s.steps, openStep].map((st, idx) => ({ ...st, order: idx + 1 })),
      }));
    }
  };

  const waitForBridgeReady = (
    targetKind: BridgeTargetKind,
    timeoutMs = 15000
  ): Promise<void> => {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Target page bridge did not respond before timeout.'));
        }
      }, timeoutMs);

      bridgeReadyResolvers.current.push({
        targetKind,
        resolve: () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve();
          }
        },
      });
    });
  };

  const executeStepInBridge = (
    step: TestStep,
    targetKind: BridgeTargetKind
  ): Promise<StepExecutionResult> => {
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

      postToBridge(
        {
          type: 'EXECUTE_STEP',
          requestId,
          step,
        },
        targetKind
      );
    });
  };

  const runSuiteAutomation = async (
    suiteToRun: TestSuite,
    options?: { launchedByAnchor?: boolean; forceHeadless?: boolean }
  ) => {
    if (!suiteToRun.steps.length) {
      showNotice('error', 'Add or record at least one step before running.');
      return;
    }

    const useHeadless = Boolean(options?.forceHeadless ?? headless);
    const targetKind: BridgeTargetKind = useHeadless ? 'headless' : 'runner';

    // Stop active recording in the separate Recorder window if it was left on
    if (browserModeRef.current === 'record' || browserModeRef.current === 'assert') {
      postToBridge({ type: 'SET_MODE', mode: 'idle' }, 'record');
    }

    stopRunFlag.current = false;
    browserModeRef.current = 'replay';
    setBrowserMode('replay');
    navigatingPendingRef.current[targetKind] = false;
    setStepResultsBySuite((prev) => ({ ...prev, [suiteToRun.id]: {} }));

    const startedAt = new Date().toISOString();
    const runT0 = performance.now();
    const stepResults: StepExecutionResult[] = [];

    const firstOpen = suiteToRun.steps.find((s) => s.enabled && s.action === 'open' && s.value);
    const initialUrl = firstOpen?.value || suiteToRun.targetUrl;

    setRunningStepLabel(
      `${useHeadless ? '[Headless] ' : '[Runner] '}Opening ${initialUrl}...`
    );

    const readyPromise = waitForBridgeReady(targetKind, 20000);
    if (useHeadless) {
      setHeadlessFrameUrl(toProxySrc(initialUrl, 'headless'));
      setHeadlessFrameKey((k) => k + 1);
    } else if (!options?.launchedByAnchor && runAnchorFallbackRef.current) {
      runAnchorFallbackRef.current.href = toProxySrc(initialUrl, 'runner');
      runAnchorFallbackRef.current.click();
    }

    try {
      await readyPromise;
      if (stopRunFlag.current) {
        if (useHeadless) setHeadlessFrameUrl(null);
        return;
      }
      postToBridge({ type: 'SET_MODE', mode: 'replay' }, targetKind);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load target page.';
      showNotice('error', msg);
      browserModeRef.current = 'idle';
      setBrowserMode('idle');
      setRunningStepLabel(null);
      if (useHeadless) setHeadlessFrameUrl(null);
      return;
    }

    for (let i = 0; i < suiteToRun.steps.length; i += 1) {
      if (stopRunFlag.current) break;
      const step = suiteToRun.steps[i];

      if (!step.enabled) {
        stepResults.push({
          stepId: step.id,
          order: i + 1,
          action: step.action,
          targetLabel: step.targetLabel,
          status: 'skipped',
          actualValue: 'Disabled step',
          durationMs: 0,
        });
        continue;
      }

      if (navigatingPendingRef.current[targetKind]) {
        try {
          await waitForBridgeReady(targetKind, 15000);
          postToBridge({ type: 'SET_MODE', mode: 'replay' }, targetKind);
        } catch {
          navigatingPendingRef.current[targetKind] = false;
        }
      }

      const stepStatusMsg = `Step ${i + 1}/${suiteToRun.steps.length}: ${step.action} (${step.targetLabel})`;
      setActiveRunningStepId(step.id);
      setRunningStepLabel(`${useHeadless ? '[Headless] ' : '[Runner] '}${stepStatusMsg}`);
      if (targetKind === 'runner') {
        postToBridge({ type: 'RUNNER_STATUS', text: stepStatusMsg }, 'runner');
      }

      let result: StepExecutionResult;

      if (step.action === 'open') {
        const openT0 = performance.now();
        const nextUrl = step.value || suiteToRun.targetUrl;
        if (step.id !== firstOpen?.id) {
          const nextReady = waitForBridgeReady(targetKind, 15000);
          if (useHeadless) {
            setHeadlessFrameUrl(toProxySrc(nextUrl, 'headless'));
            setHeadlessFrameKey((k) => k + 1);
          } else {
            postToBridge({ type: 'NAVIGATE', url: nextUrl }, 'runner');
          }
          try {
            await nextReady;
            postToBridge({ type: 'SET_MODE', mode: 'replay' }, targetKind);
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
        result = await executeStepInBridge(step, targetKind);
        result.order = i + 1;

        if (result.navigated || navigatingPendingRef.current[targetKind]) {
          try {
            await waitForBridgeReady(targetKind, 15000);
            postToBridge({ type: 'SET_MODE', mode: 'replay' }, targetKind);
          } catch {
            navigatingPendingRef.current[targetKind] = false;
          }
        }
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
      headless: useHeadless,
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
    browserModeRef.current = 'idle';
    setBrowserMode('idle');
    if (targetKind === 'runner') {
      postToBridge(
        {
          type: 'RUNNER_STATUS',
          text:
            overallStatus === 'passed'
              ? `Passed · ${passedCount}/${passedCount + failedCount} steps`
              : `Finished · ${failedCount} failed, ${passedCount} passed`,
        },
        'runner'
      );
    }
    if (useHeadless) {
      setHeadlessFrameUrl(null);
    }

    if (overallStatus === 'passed') {
      showNotice(
        'info',
        `${useHeadless ? 'Headless run' : 'Run'} completed: ${passedCount}/${passedCount + failedCount} steps passed.`
      );
    } else {
      showNotice(
        'error',
        `${useHeadless ? 'Headless run' : 'Run'} finished with ${failedCount} failed step(s).`
      );
    }
  };

  const handleRunOrStop = (options?: { launchedByAnchor?: boolean }) => {
    if (browserMode === 'replay') {
      stopRunFlag.current = true;
      browserModeRef.current = 'idle';
      setBrowserMode('idle');
      setRunningStepLabel(null);
      setActiveRunningStepId(null);
      setHeadlessFrameUrl(null);
      for (const waiter of bridgeReadyResolvers.current) {
        waiter.resolve();
      }
      bridgeReadyResolvers.current = [];
      postToBridge({ type: 'RUNNER_STATUS', text: 'Stopped by user' }, 'runner');
      return;
    }
    if (activeSuite) {
      void runSuiteAutomation(activeSuite, options);
    }
  };

  const handleCreateSuite = (input: { name: string; testCaseId: string; targetUrl: string }) => {
    const now = new Date().toISOString();
    const num = suites.length + 101;
    const trimmedName = input.name.trim() || `Web Test Suite ${suites.length + 1}`;
    const trimmedId = input.testCaseId.trim() || `TC-${num}`;
    const trimmedUrl = input.targetUrl.trim();
    const normalizedUrl =
      trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://')
        ? trimmedUrl
        : trimmedUrl
        ? `https://${trimmedUrl}`
        : 'https://demoqa.com/';

    const created: TestSuite = {
      id: makeId('suite'),
      testCaseId: trimmedId,
      name: trimmedName,
      targetUrl: normalizedUrl,
      description: 'Manually recorded website verification flow.',
      createdAt: now,
      updatedAt: now,
      steps: [],
    };
    setSuites((prev) => [created, ...prev]);
    setActiveSuiteId(created.id);
    setActiveTab('recorder');
    showNotice('info', `Created suite "${created.name}" (${created.testCaseId}).`);
  };

  const handleRenameSuite = (suiteId: string, nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed) return;
    updateSuite(suiteId, (s) => ({ ...s, name: trimmed }));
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
    postToBridge({ type: 'HIGHLIGHT_LOCATOR', strategy, locator }, 'record');
  };

  const handleResetSuites = () => {
    const fresh = createStarterSuites();
    setSuites(fresh);
    setActiveSuiteId(fresh[0].id);
    showNotice('info', 'Restored starter test suite.');
  };

  const latestSuiteRun = activeSuite
    ? runHistory.find((r) => r.suiteId === activeSuite.id)
    : undefined;

  const runWindowHref = useMemo(() => {
    if (!activeSuite) return '';
    const firstOpen = activeSuite.steps.find((s) => s.enabled && s.action === 'open' && s.value);
    return toProxySrc(firstOpen?.value || activeSuite.targetUrl, 'runner');
  }, [activeSuite]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isRunning={browserMode === 'replay'}
        canRun={Boolean(activeSuite && activeSuite.steps.length > 0)}
        headless={headless}
        runWindowHref={runWindowHref}
        onToggleHeadless={setHeadless}
        onRunOrStop={handleRunOrStop}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto p-5 space-y-4">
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

        {activeSuite && (
          <WorkspaceToolbar
            suites={suites}
            activeSuite={activeSuite}
            displayUrl={displayUrl || activeSuite.targetUrl}
            browserMode={browserMode}
            windowConnected={windowConnected}
            runningStepLabel={runningStepLabel}
            onSelectSuite={(id) => {
              if (browserMode === 'replay') return;
              browserModeRef.current = 'idle';
              setBrowserMode('idle');
              setActiveSuiteId(id);
            }}
            onCreateSuite={handleCreateSuite}
            onRenameSuite={handleRenameSuite}
            onDeleteSuite={handleDeleteSuite}
            onResetSuites={handleResetSuites}
            onUpdateSuiteMeta={(patch) =>
              updateSuite(activeSuite.id, (s) => ({ ...s, ...patch }))
            }
            onLaunchWindow={handleLaunchWindow}
            onExportExcel={() => exportSuiteToExcel(activeSuite, labelConfig, latestSuiteRun)}
            onExportJson={() => exportSuiteToJson(activeSuite)}
            onImportFile={handleImportFile}
          />
        )}

        {activeSuite && activeTab === 'recorder' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-6">
              <StepEditorPane
                testCaseId={activeSuite.testCaseId}
                suiteName={activeSuite.name}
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

            <div className="lg:col-span-6">
              <SeleniumCodeView suite={activeSuite} headless={headless} />
            </div>
          </div>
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

      <a
        ref={runAnchorFallbackRef}
        href={runWindowHref || '#'}
        target="stepforge_runner_window"
        rel="opener"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Offscreen 1440x900 headless execution frame */}
      {headlessFrameUrl && (
        <iframe
          key={headlessFrameKey}
          ref={headlessIframeRef}
          src={headlessFrameUrl}
          title="Headless Runner Frame"
          aria-hidden="true"
          tabIndex={-1}
          sandbox="allow-scripts allow-forms allow-same-origin"
          className="fixed -left-[9999px] top-0 w-[1440px] h-[900px] opacity-0 pointer-events-none border-0"
        />
      )}
    </div>
  );
}
