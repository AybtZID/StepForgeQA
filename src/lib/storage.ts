import {
  PRESET_LABEL_CONFIGS,
  type LabelConfig,
  type TestRunResult,
  type TestSuite,
} from '../types/qa.ts';

const KEYS = {
  suites: 'stepforge_qa_suites_v1',
  activeSuiteId: 'stepforge_qa_active_suite_v1',
  labels: 'stepforge_qa_labels_v1',
  history: 'stepforge_qa_history_v1',
};

const OLD_DEMO_IDS = new Set([
  'suite-store-checkout',
  'suite-auth-portal',
  'suite-sprintflow-tasks',
]);

export function createStarterSuites(): TestSuite[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'suite-demoqa-textbox',
      testCaseId: 'TC-101',
      name: 'DemoQA Text Box Submission',
      targetUrl: 'https://demoqa.com/text-box',
      description: 'Fills out the DemoQA Text Box form, submits, and verifies the rendered output.',
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: 'dq-1',
          order: 1,
          enabled: true,
          action: 'open',
          targetLabel: 'DemoQA Text Box',
          activeStrategy: 'css',
          locators: { css: 'body' },
          value: 'https://demoqa.com/text-box',
          expectedResult: 'DemoQA Text Box page loads',
          timeoutMs: 8000,
        },
        {
          id: 'dq-2',
          order: 2,
          enabled: true,
          action: 'type',
          targetLabel: 'Full Name',
          activeStrategy: 'id',
          locators: { id: 'userName', css: '#userName', xpath: '//*[@id="userName"]' },
          value: 'Alex Rivera',
          expectedResult: 'Full Name input filled',
          timeoutMs: 5000,
        },
        {
          id: 'dq-3',
          order: 3,
          enabled: true,
          action: 'type',
          targetLabel: 'Email',
          activeStrategy: 'id',
          locators: { id: 'userEmail', css: '#userEmail', xpath: '//*[@id="userEmail"]' },
          value: 'alex.rivera@example.com',
          expectedResult: 'Email input filled',
          timeoutMs: 5000,
        },
        {
          id: 'dq-4',
          order: 4,
          enabled: true,
          action: 'click',
          targetLabel: 'Submit',
          activeStrategy: 'id',
          locators: { id: 'submit', css: '#submit', xpath: '//*[@id="submit"]' },
          value: '',
          expectedResult: 'Form submits and renders output block',
          timeoutMs: 5000,
        },
        {
          id: 'dq-5',
          order: 5,
          enabled: true,
          action: 'assertText',
          targetLabel: 'Output Name',
          activeStrategy: 'id',
          locators: { id: 'name', css: '#name', xpath: '//*[@id="name"]' },
          value: '',
          expectedResult: 'Alex Rivera',
          timeoutMs: 5000,
        },
      ],
    },
  ];
}

export function loadSuites(): TestSuite[] {
  try {
    const raw = localStorage.getItem(KEYS.suites);
    if (!raw) return createStarterSuites();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = parsed.filter(
        (s: TestSuite) => !(OLD_DEMO_IDS.has(s.id) && String(s.targetUrl).startsWith('/demo/'))
      );
      return cleaned.length > 0 ? cleaned : createStarterSuites();
    }
    return createStarterSuites();
  } catch {
    return createStarterSuites();
  }
}

export function saveSuites(suites: TestSuite[]): void {
  try {
    localStorage.setItem(KEYS.suites, JSON.stringify(suites));
  } catch {
    // ignore quota errors
  }
}

export function loadActiveSuiteId(suites: TestSuite[]): string {
  try {
    const stored = localStorage.getItem(KEYS.activeSuiteId);
    if (stored && suites.some((s) => s.id === stored)) return stored;
  } catch {}
  return suites[0]?.id || '';
}

export function saveActiveSuiteId(id: string): void {
  try {
    localStorage.setItem(KEYS.activeSuiteId, id);
  } catch {}
}

export function loadLabelConfig(): LabelConfig {
  try {
    const raw = localStorage.getItem(KEYS.labels);
    if (!raw) return PRESET_LABEL_CONFIGS.english;
    return { ...PRESET_LABEL_CONFIGS.english, ...JSON.parse(raw) };
  } catch {
    return PRESET_LABEL_CONFIGS.english;
  }
}

export function saveLabelConfig(config: LabelConfig): void {
  try {
    localStorage.setItem(KEYS.labels, JSON.stringify(config));
  } catch {}
}

export function loadRunHistory(): TestRunResult[] {
  try {
    const raw = localStorage.getItem(KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRunHistory(history: TestRunResult[]): void {
  try {
    localStorage.setItem(KEYS.history, JSON.stringify(history.slice(0, 50)));
  } catch {}
}

export function exportSuiteToJson(suite: TestSuite): void {
  const blob = new Blob([JSON.stringify(suite, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = suite.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'suite';
  a.href = url;
  a.download = `${slug}.stepforge.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importSuiteFromJson(file: File): Promise<TestSuite> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.steps)) {
    throw new Error('Invalid JSON test suite format. Missing steps array.');
  }
  const now = new Date().toISOString();
  return {
    id: `suite-${Math.random().toString(36).slice(2, 9)}`,
    name: String(parsed.name || file.name.replace(/\.json$/i, '')),
    testCaseId: String(parsed.testCaseId || 'TC-JSON'),
    targetUrl: String(parsed.targetUrl || 'https://demoqa.com/'),
    description: String(parsed.description || 'Imported JSON test suite.'),
    createdAt: now,
    updatedAt: now,
    steps: parsed.steps.map((s: Record<string, unknown>, idx: number) => ({
      id: `step-${Math.random().toString(36).slice(2, 9)}`,
      order: idx + 1,
      enabled: s.enabled !== false,
      action: (s.action as TestSuite['steps'][number]['action']) || 'click',
      targetLabel: String(s.targetLabel || `Step ${idx + 1}`),
      activeStrategy: (s.activeStrategy as TestSuite['steps'][number]['activeStrategy']) || 'css',
      locators: (typeof s.locators === 'object' && s.locators ? s.locators : {}) as TestSuite['steps'][number]['locators'],
      value: String(s.value ?? ''),
      expectedResult: String(s.expectedResult ?? ''),
      timeoutMs: Number(s.timeoutMs) || 5000,
      notes: s.notes ? String(s.notes) : undefined,
    })),
  };
}
