import * as XLSX from 'xlsx';
import {
  PRESET_LABEL_CONFIGS,
  type LabelConfig,
  type LocatorStrategy,
  type StepAction,
  type TestRunResult,
  type TestStep,
  type TestSuite,
} from '../types/qa.ts';

const VALID_ACTIONS = new Set<StepAction>([
  'open',
  'click',
  'type',
  'select',
  'check',
  'pressKey',
  'waitForElement',
  'assertText',
  'assertVisible',
  'assertValue',
  'assertUrl',
]);

const VALID_STRATEGIES = new Set<LocatorStrategy>(['testid', 'id', 'name', 'css', 'xpath']);

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function exportSuiteToExcel(
  suite: TestSuite,
  labels: LabelConfig,
  latestRun?: TestRunResult
): void {
  const wb = XLSX.utils.book_new();

  const headers = [
    labels.testCaseId,
    labels.suiteName,
    labels.stepNumber,
    labels.action,
    labels.targetElement,
    labels.locatorStrategy,
    labels.locatorValue,
    labels.testData,
    labels.expectedResult,
    labels.actualResult,
    labels.status,
    labels.durationMs,
  ];

  const rows = suite.steps.map((step, index) => {
    const stepRes = latestRun?.stepResults.find((r) => r.stepId === step.id);
    const locatorVal =
      step.locators[step.activeStrategy] ||
      step.locators.testid ||
      step.locators.id ||
      step.locators.name ||
      step.locators.css ||
      step.locators.xpath ||
      '';

    return [
      suite.testCaseId,
      suite.name,
      index + 1,
      step.action,
      step.targetLabel,
      step.activeStrategy,
      locatorVal,
      step.value,
      step.expectedResult,
      stepRes?.actualValue ?? '',
      step.enabled ? (stepRes?.status ?? 'Pending') : 'Skipped',
      stepRes?.durationMs ?? 0,
    ];
  });

  const testCasesSheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  testCasesSheet['!cols'] = [
    { wch: 14 },
    { wch: 26 },
    { wch: 10 },
    { wch: 16 },
    { wch: 24 },
    { wch: 16 },
    { wch: 36 },
    { wch: 22 },
    { wch: 32 },
    { wch: 28 },
    { wch: 12 },
    { wch: 14 },
  ];

  XLSX.utils.book_append_sheet(wb, testCasesSheet, 'Test Cases');

  const totalSteps = suite.steps.filter((s) => s.enabled).length;
  const passed = latestRun?.passedCount ?? 0;
  const failed = latestRun?.failedCount ?? 0;
  const passRate = totalSteps > 0 && latestRun ? `${Math.round((passed / totalSteps) * 100)}%` : 'Not Run';

  const summaryRows = [
    ['Suite Property', 'Value'],
    [labels.testCaseId, suite.testCaseId],
    [labels.suiteName, suite.name],
    ['Target URL', suite.targetUrl],
    ['Description', suite.description],
    ['Total Enabled Steps', totalSteps],
    ['Last Run Status', latestRun ? latestRun.status.toUpperCase() : 'NOT RUN'],
    ['Passed Steps', passed],
    ['Failed Steps', failed],
    ['Pass Rate', passRate],
    ['Run Duration (ms)', latestRun?.durationMs ?? 0],
    ['Last Run At', latestRun?.finishedAt ?? '-'],
  ];

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 24 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Execution Summary');

  // Machine-readable mapping sheet so renamed custom headers still re-import cleanly
  const metaRows = [
    ['key', 'header'],
    ['testCaseId', labels.testCaseId],
    ['suiteName', labels.suiteName],
    ['stepNumber', labels.stepNumber],
    ['action', labels.action],
    ['targetElement', labels.targetElement],
    ['locatorStrategy', labels.locatorStrategy],
    ['locatorValue', labels.locatorValue],
    ['testData', labels.testData],
    ['expectedResult', labels.expectedResult],
    ['status', labels.status],
    ['targetUrl', suite.targetUrl],
    ['description', suite.description],
  ];
  const metaSheet = XLSX.utils.aoa_to_sheet(metaRows);
  XLSX.utils.book_append_sheet(wb, metaSheet, 'StepForge_Config');

  const safeFile = suite.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'test-cases';
  XLSX.writeFile(wb, `${safeFile}-${suite.testCaseId.toLowerCase()}.xlsx`);
}

function getFieldValue(
  row: Record<string, unknown>,
  candidates: Array<string | undefined>
): string {
  for (const key of candidates) {
    if (!key) continue;
    if (key in row && row[key] != null) {
      return String(row[key]).trim();
    }
    const lowerKey = key.toLowerCase();
    const matched = Object.keys(row).find((k) => k.trim().toLowerCase() === lowerKey);
    if (matched && row[matched] != null) {
      return String(row[matched]).trim();
    }
  }
  return '';
}

export async function importSuiteFromExcel(
  file: File,
  currentLabels: LabelConfig
): Promise<TestSuite> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  const sheetName = wb.SheetNames.includes('Test Cases') ? 'Test Cases' : wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('The Excel workbook contains no readable sheets.');
  }

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: '' });
  if (!rows.length) {
    throw new Error('No test case rows were found in the selected Excel sheet.');
  }

  // Read optional StepForge_Config metadata for custom header mapping & targetUrl
  const metaMap: Record<string, string> = {};
  if (wb.SheetNames.includes('StepForge_Config')) {
    const metaRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['StepForge_Config'], { defval: '' });
    metaRows.forEach((mr) => {
      const k = String(mr.key || '').trim();
      const h = String(mr.header || '').trim();
      if (k && h) metaMap[k] = h;
    });
  }

  // Also check Execution Summary for Target URL
  let summaryTargetUrl = '';
  let summaryDescription = '';
  if (wb.SheetNames.includes('Execution Summary')) {
    const sumRows = XLSX.utils.sheet_to_json<Array<unknown>>(wb.Sheets['Execution Summary'], { header: 1 });
    sumRows.forEach((pair) => {
      if (pair[0] === 'Target URL' && pair[1]) summaryTargetUrl = String(pair[1]).trim();
      if (pair[0] === 'Description' && pair[1]) summaryDescription = String(pair[1]).trim();
    });
  }

  const en = PRESET_LABEL_CONFIGS.english;
  const id = PRESET_LABEL_CONFIGS.indonesian;

  const firstRow = rows[0];
  const suiteName =
    getFieldValue(firstRow, [metaMap.suiteName, currentLabels.suiteName, en.suiteName, id.suiteName, 'Suite']) ||
    file.name.replace(/\.xlsx?$/i, '');
  const testCaseId =
    getFieldValue(firstRow, [metaMap.testCaseId, currentLabels.testCaseId, en.testCaseId, id.testCaseId, 'ID']) ||
    'TC-IMP';

  const steps: TestStep[] = rows.map((row, idx) => {
    const rawAction = getFieldValue(row, [metaMap.action, currentLabels.action, en.action, id.action, 'Action', 'Keyword']);
    const action: StepAction = VALID_ACTIONS.has(rawAction as StepAction)
      ? (rawAction as StepAction)
      : 'click';

    const rawStrategy = getFieldValue(row, [
      metaMap.locatorStrategy,
      currentLabels.locatorStrategy,
      en.locatorStrategy,
      id.locatorStrategy,
      'Strategy',
    ]).toLowerCase();
    const activeStrategy: LocatorStrategy = VALID_STRATEGIES.has(rawStrategy as LocatorStrategy)
      ? (rawStrategy as LocatorStrategy)
      : 'css';

    const locatorValue = getFieldValue(row, [
      metaMap.locatorValue,
      currentLabels.locatorValue,
      en.locatorValue,
      id.locatorValue,
      'Locator',
      'Selector',
    ]);

    const targetLabel =
      getFieldValue(row, [
        metaMap.targetElement,
        currentLabels.targetElement,
        en.targetElement,
        id.targetElement,
        'Target',
      ]) || `Step ${idx + 1}`;

    const value = getFieldValue(row, [metaMap.testData, currentLabels.testData, en.testData, id.testData, 'Data', 'Input']);
    const expectedResult = getFieldValue(row, [
      metaMap.expectedResult,
      currentLabels.expectedResult,
      en.expectedResult,
      id.expectedResult,
      'Expected',
    ]);
    const rawStatus = getFieldValue(row, [metaMap.status, currentLabels.status, en.status, id.status, 'Status']).toLowerCase();

    const locators: Partial<Record<LocatorStrategy, string>> = {};
    if (locatorValue) {
      locators[activeStrategy] = locatorValue;
    }

    return {
      id: makeId('step'),
      order: idx + 1,
      enabled: rawStatus !== 'skipped' && rawStatus !== 'disabled',
      action,
      targetLabel,
      activeStrategy,
      locators,
      value,
      expectedResult,
      timeoutMs: 5000,
    };
  });

  const openStep = steps.find((s) => s.action === 'open' && s.value);
  const targetUrl = summaryTargetUrl || metaMap.targetUrl || openStep?.value || 'https://demoqa.com/';
  const now = new Date().toISOString();

  return {
    id: makeId('suite'),
    name: `${suiteName} (Imported)`,
    testCaseId,
    targetUrl,
    description: summaryDescription || `Re-imported from ${file.name} for consistent automated execution.`,
    createdAt: now,
    updatedAt: now,
    steps,
  };
}
