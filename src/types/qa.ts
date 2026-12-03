export type LocatorStrategy = 'testid' | 'id' | 'name' | 'css' | 'xpath';

export type StepAction =
  | 'open'
  | 'click'
  | 'type'
  | 'select'
  | 'check'
  | 'pressKey'
  | 'waitForElement'
  | 'assertText'
  | 'assertVisible'
  | 'assertValue'
  | 'assertUrl';

export type SeleniumLanguage = 'nodejs' | 'python' | 'java';

export type BrowserMode = 'idle' | 'record' | 'assert' | 'replay';

export interface TestStep {
  id: string;
  order: number;
  enabled: boolean;
  action: StepAction;
  targetLabel: string;
  activeStrategy: LocatorStrategy;
  locators: Partial<Record<LocatorStrategy, string>>;
  value: string;
  expectedResult: string;
  timeoutMs: number;
  notes?: string;
}

export interface TestSuite {
  id: string;
  name: string;
  testCaseId: string;
  targetUrl: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  steps: TestStep[];
}

export interface LabelConfig {
  presetName: 'english' | 'indonesian' | 'custom';
  testCaseId: string;
  suiteName: string;
  stepNumber: string;
  action: string;
  targetElement: string;
  locatorStrategy: string;
  locatorValue: string;
  testData: string;
  expectedResult: string;
  actualResult: string;
  status: string;
  durationMs: string;
}

export interface StepExecutionResult {
  stepId: string;
  order: number;
  action: StepAction;
  targetLabel: string;
  status: 'passed' | 'failed' | 'skipped';
  actualValue: string;
  errorMessage?: string;
  durationMs: number;
}

export interface TestRunResult {
  id: string;
  suiteId: string;
  suiteName: string;
  testCaseId: string;
  targetUrl: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  status: 'passed' | 'failed';
  passedCount: number;
  failedCount: number;
  skippedCount: number;
  stepResults: StepExecutionResult[];
}

export const PRESET_LABEL_CONFIGS: Record<'english' | 'indonesian', LabelConfig> = {
  english: {
    presetName: 'english',
    testCaseId: 'Test Case ID',
    suiteName: 'Suite Name',
    stepNumber: 'Step #',
    action: 'Action',
    targetElement: 'Target Element',
    locatorStrategy: 'Locator Strategy',
    locatorValue: 'Locator Value',
    testData: 'Test Data',
    expectedResult: 'Expected Result',
    actualResult: 'Actual Result',
    status: 'Status',
    durationMs: 'Duration (ms)',
  },
  indonesian: {
    presetName: 'indonesian',
    testCaseId: 'ID Test Case',
    suiteName: 'Nama Suite',
    stepNumber: 'Langkah',
    action: 'Aksi',
    targetElement: 'Elemen Target',
    locatorStrategy: 'Strategi Locator',
    locatorValue: 'Nilai Locator',
    testData: 'Data Uji',
    expectedResult: 'Hasil Diharapkan',
    actualResult: 'Hasil Aktual',
    status: 'Status',
    durationMs: 'Durasi (ms)',
  },
};

export const ACTION_OPTIONS: Array<{ value: StepAction; label: string; needsLocator: boolean; needsValue: boolean; isAssertion: boolean }> = [
  { value: 'open', label: 'Open URL', needsLocator: false, needsValue: true, isAssertion: false },
  { value: 'click', label: 'Click Element', needsLocator: true, needsValue: false, isAssertion: false },
  { value: 'type', label: 'Type Text', needsLocator: true, needsValue: true, isAssertion: false },
  { value: 'select', label: 'Select Option', needsLocator: true, needsValue: true, isAssertion: false },
  { value: 'check', label: 'Set Checkbox', needsLocator: true, needsValue: true, isAssertion: false },
  { value: 'pressKey', label: 'Press Key', needsLocator: true, needsValue: true, isAssertion: false },
  { value: 'waitForElement', label: 'Wait For Visible', needsLocator: true, needsValue: false, isAssertion: false },
  { value: 'assertText', label: 'Assert Text Contains', needsLocator: true, needsValue: false, isAssertion: true },
  { value: 'assertVisible', label: 'Assert Visible', needsLocator: true, needsValue: false, isAssertion: true },
  { value: 'assertValue', label: 'Assert Input Value', needsLocator: true, needsValue: false, isAssertion: true },
  { value: 'assertUrl', label: 'Assert URL Contains', needsLocator: false, needsValue: false, isAssertion: true },
];

export const DEMO_TARGETS = [
  {
    id: 'demo-store',
    name: 'Northwind Gear Storefront',
    url: '/demo/store',
    summary: 'E-commerce catalog filter, cart, promo code & checkout flow',
  },
  {
    id: 'demo-auth',
    name: 'CloudDesk Auth Portal',
    url: '/demo/auth',
    summary: 'Login validation, session state & profile settings update',
  },
  {
    id: 'demo-workspace',
    name: 'SprintFlow Task Tracker',
    url: '/demo/workspace',
    summary: 'Task creation, priority select, filtering & completion toggle',
  },
];
