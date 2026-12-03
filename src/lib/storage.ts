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

export function createStarterSuites(): TestSuite[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'suite-store-checkout',
      testCaseId: 'TC-101',
      name: 'Storefront Cart & Promo Checkout',
      targetUrl: '/demo/store',
      description: 'Adds a mechanical keyboard, applies SAVE10 promo code, completes checkout, and verifies confirmation banner.',
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: 'st-1',
          order: 1,
          enabled: true,
          action: 'open',
          targetLabel: 'Northwind Storefront',
          activeStrategy: 'css',
          locators: { css: 'body' },
          value: '/demo/store',
          expectedResult: 'Storefront catalog loads',
          timeoutMs: 5000,
        },
        {
          id: 'st-2',
          order: 2,
          enabled: true,
          action: 'click',
          targetLabel: 'Add Tactile Mechanical Keyboard',
          activeStrategy: 'testid',
          locators: {
            testid: '[data-testid="add-kb-pro"]',
            css: 'button[data-testid="add-kb-pro"]',
            xpath: '//*[@data-testid="add-kb-pro"]',
          },
          value: '',
          expectedResult: 'Item added to cart',
          timeoutMs: 5000,
        },
        {
          id: 'st-3',
          order: 3,
          enabled: true,
          action: 'click',
          targetLabel: 'Cart Button',
          activeStrategy: 'testid',
          locators: {
            testid: '[data-testid="cart-button"]',
            id: 'toggle-cart-btn',
            css: '#toggle-cart-btn',
          },
          value: '',
          expectedResult: 'Checkout summary opens',
          timeoutMs: 5000,
        },
        {
          id: 'st-4',
          order: 4,
          enabled: true,
          action: 'type',
          targetLabel: 'Full Name',
          activeStrategy: 'id',
          locators: { id: 'customer-name', name: 'customerName', css: '#customer-name' },
          value: 'Alex Rivera',
          expectedResult: 'Field accepts customer name',
          timeoutMs: 5000,
        },
        {
          id: 'st-5',
          order: 5,
          enabled: true,
          action: 'type',
          targetLabel: 'Email Address',
          activeStrategy: 'id',
          locators: { id: 'customer-email', name: 'customerEmail', css: '#customer-email' },
          value: 'alex@northwind.io',
          expectedResult: 'Field accepts email address',
          timeoutMs: 5000,
        },
        {
          id: 'st-6',
          order: 6,
          enabled: true,
          action: 'type',
          targetLabel: 'Promo Code',
          activeStrategy: 'id',
          locators: { id: 'coupon-code', name: 'coupon', css: '#coupon-code' },
          value: 'SAVE10',
          expectedResult: 'Promo code entered',
          timeoutMs: 5000,
        },
        {
          id: 'st-7',
          order: 7,
          enabled: true,
          action: 'click',
          targetLabel: 'Apply Promo Button',
          activeStrategy: 'id',
          locators: { id: 'apply-coupon-btn', css: '#apply-coupon-btn' },
          value: '',
          expectedResult: '10% discount applied',
          timeoutMs: 5000,
        },
        {
          id: 'st-8',
          order: 8,
          enabled: true,
          action: 'check',
          targetLabel: 'Accept Return Policy',
          activeStrategy: 'id',
          locators: { id: 'accept-terms', name: 'acceptTerms', css: '#accept-terms' },
          value: 'true',
          expectedResult: 'Policy checkbox checked',
          timeoutMs: 5000,
        },
        {
          id: 'st-9',
          order: 9,
          enabled: true,
          action: 'click',
          targetLabel: 'Place Order',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="place-order"]', id: 'place-order-btn', css: '#place-order-btn' },
          value: '',
          expectedResult: 'Order submission succeeds',
          timeoutMs: 5000,
        },
        {
          id: 'st-10',
          order: 10,
          enabled: true,
          action: 'assertText',
          targetLabel: 'Order Confirmation Banner',
          activeStrategy: 'testid',
          locators: {
            testid: '[data-testid="order-success-banner"]',
            css: '[data-testid="order-success-banner"]',
          },
          value: '',
          expectedResult: 'Order confirmed!',
          timeoutMs: 5000,
        },
      ],
    },
    {
      id: 'suite-auth-portal',
      testCaseId: 'TC-102',
      name: 'CloudDesk Sign-In & Profile Save',
      targetUrl: '/demo/auth',
      description: 'Signs into CloudDesk Portal, updates display name, and verifies saved profile feedback.',
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: 'auth-1',
          order: 1,
          enabled: true,
          action: 'open',
          targetLabel: 'CloudDesk Portal',
          activeStrategy: 'css',
          locators: { css: 'body' },
          value: '/demo/auth',
          expectedResult: 'Sign-in screen visible',
          timeoutMs: 5000,
        },
        {
          id: 'auth-2',
          order: 2,
          enabled: true,
          action: 'type',
          targetLabel: 'Work Email',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="email-input"]', id: 'login-email', name: 'email' },
          value: 'qa@clouddesk.io',
          expectedResult: 'Email populated',
          timeoutMs: 5000,
        },
        {
          id: 'auth-3',
          order: 3,
          enabled: true,
          action: 'type',
          targetLabel: 'Password',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="password-input"]', id: 'login-password', name: 'password' },
          value: 'TestPass123',
          expectedResult: 'Password populated',
          timeoutMs: 5000,
        },
        {
          id: 'auth-4',
          order: 4,
          enabled: true,
          action: 'click',
          targetLabel: 'Sign In Button',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="sign-in-btn"]', id: 'login-submit-btn' },
          value: '',
          expectedResult: 'User authenticated',
          timeoutMs: 5000,
        },
        {
          id: 'auth-5',
          order: 5,
          enabled: true,
          action: 'assertText',
          targetLabel: 'Welcome Banner',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="welcome-banner"]' },
          value: '',
          expectedResult: 'Welcome back',
          timeoutMs: 5000,
        },
      ],
    },
    {
      id: 'suite-sprintflow-tasks',
      testCaseId: 'TC-103',
      name: 'SprintFlow Create & Filter Task',
      targetUrl: '/demo/workspace',
      description: 'Creates a High priority QA task and verifies it updates the task counter.',
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: 'sf-1',
          order: 1,
          enabled: true,
          action: 'open',
          targetLabel: 'SprintFlow Tracker',
          activeStrategy: 'css',
          locators: { css: 'body' },
          value: '/demo/workspace',
          expectedResult: 'Task tracker loads',
          timeoutMs: 5000,
        },
        {
          id: 'sf-2',
          order: 2,
          enabled: true,
          action: 'type',
          targetLabel: 'Task Title',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="task-title-input"]', id: 'task-title' },
          value: 'Verify Selenium export script',
          expectedResult: 'Task title entered',
          timeoutMs: 5000,
        },
        {
          id: 'sf-3',
          order: 3,
          enabled: true,
          action: 'select',
          targetLabel: 'Priority',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="task-priority-select"]', id: 'task-priority' },
          value: 'High',
          expectedResult: 'High priority selected',
          timeoutMs: 5000,
        },
        {
          id: 'sf-4',
          order: 4,
          enabled: true,
          action: 'click',
          targetLabel: 'Add Task Button',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="add-task-btn"]', id: 'add-task-btn' },
          value: '',
          expectedResult: 'Task appended to list',
          timeoutMs: 5000,
        },
        {
          id: 'sf-5',
          order: 5,
          enabled: true,
          action: 'assertText',
          targetLabel: 'Open Task Counter',
          activeStrategy: 'testid',
          locators: { testid: '[data-testid="task-counter"]', id: 'open-count-label' },
          value: '',
          expectedResult: '3 open tasks',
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
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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
    targetUrl: String(parsed.targetUrl || '/demo/store'),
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
