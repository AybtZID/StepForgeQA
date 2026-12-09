import type { LocatorStrategy, SeleniumLanguage, TestStep, TestSuite } from '../types/qa.ts';

function resolveStepLocator(step: TestStep): { strategy: LocatorStrategy; locator: string } {
  const strategy = step.activeStrategy || 'css';
  const fallback =
    step.locators[strategy] ||
    step.locators.testid ||
    step.locators.id ||
    step.locators.name ||
    step.locators.css ||
    step.locators.xpath ||
    'body';

  if (step.locators[strategy]) {
    return { strategy, locator: step.locators[strategy] as string };
  }
  if (step.locators.testid) return { strategy: 'testid', locator: step.locators.testid };
  if (step.locators.id) return { strategy: 'id', locator: step.locators.id };
  if (step.locators.name) return { strategy: 'name', locator: step.locators.name };
  if (step.locators.css) return { strategy: 'css', locator: step.locators.css };
  if (step.locators.xpath) return { strategy: 'xpath', locator: step.locators.xpath };
  return { strategy, locator: fallback };
}

function normalizeTestIdCss(locator: string): string {
  if (locator.startsWith('[')) return locator;
  return `[data-testid="${locator.replace(/"/g, '\\"')}"]`;
}

function escapeJsString(str: string): string {
  return JSON.stringify(str);
}

function escapePyString(str: string): string {
  return JSON.stringify(str);
}

function escapeJavaString(str: string): string {
  return JSON.stringify(str);
}

function slugifyIdentifier(name: string, fallback = 'GeneratedTest'): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  if (!cleaned) return fallback;
  return /^[0-9]/.test(cleaned) ? `Test${cleaned}` : cleaned;
}

function snakeCase(name: string, fallback = 'generated_flow'): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

function resolveFullUrl(targetUrl: string, baseOrigin: string): string {
  if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
    return targetUrl;
  }
  return `${baseOrigin.replace(/\/$/, '')}${targetUrl.startsWith('/') ? '' : '/'}${targetUrl}`;
}

function toNodeBy(strategy: LocatorStrategy, locator: string): string {
  switch (strategy) {
    case 'id':
      return `By.id(${escapeJsString(locator.replace(/^#/, ''))})`;
    case 'name':
      return `By.name(${escapeJsString(locator)})`;
    case 'xpath':
      return `By.xpath(${escapeJsString(locator)})`;
    case 'testid':
      return `By.css(${escapeJsString(normalizeTestIdCss(locator))})`;
    case 'css':
    default:
      return `By.css(${escapeJsString(locator)})`;
  }
}

function toPythonBy(strategy: LocatorStrategy, locator: string): string {
  switch (strategy) {
    case 'id':
      return `(By.ID, ${escapePyString(locator.replace(/^#/, ''))})`;
    case 'name':
      return `(By.NAME, ${escapePyString(locator)})`;
    case 'xpath':
      return `(By.XPATH, ${escapePyString(locator)})`;
    case 'testid':
      return `(By.CSS_SELECTOR, ${escapePyString(normalizeTestIdCss(locator))})`;
    case 'css':
    default:
      return `(By.CSS_SELECTOR, ${escapePyString(locator)})`;
  }
}

function toJavaBy(strategy: LocatorStrategy, locator: string): string {
  switch (strategy) {
    case 'id':
      return `By.id(${escapeJavaString(locator.replace(/^#/, ''))})`;
    case 'name':
      return `By.name(${escapeJavaString(locator)})`;
    case 'xpath':
      return `By.xpath(${escapeJavaString(locator)})`;
    case 'testid':
      return `By.cssSelector(${escapeJavaString(normalizeTestIdCss(locator))})`;
    case 'css':
    default:
      return `By.cssSelector(${escapeJavaString(locator)})`;
  }
}

function generateNodeMocha(suite: TestSuite, baseOrigin: string, headless: boolean): string {
  const activeSteps = suite.steps.filter((s) => s.enabled);
  const startUrl = resolveFullUrl(suite.targetUrl, baseOrigin);

  const lines: string[] = [
    `// Framework: Mocha + selenium-webdriver (Node.js${headless ? ' · Headless' : ''})`,
    `// Install: npm install selenium-webdriver mocha chromedriver`,
    `// Run: npx mocha ${snakeCase(suite.name)}.spec.js`,
    ``,
    `const { Builder, By, Key, until } = require('selenium-webdriver');`,
    ...(headless ? [`const chrome = require('selenium-webdriver/chrome');`] : []),
    `const assert = require('node:assert/strict');`,
    ``,
    `const BASE_URL = process.env.TARGET_URL || ${escapeJsString(startUrl)};`,
    ``,
    `describe(${escapeJsString(`${suite.testCaseId}: ${suite.name}`)}, function () {`,
    `  this.timeout(45000);`,
    `  let driver;`,
    ``,
    `  before(async function () {`,
    ...(headless
      ? [
          `    const options = new chrome.Options().addArguments(`,
          `      '--headless=new',`,
          `      '--window-size=1440,900',`,
          `      '--disable-gpu',`,
          `      '--no-sandbox'`,
          `    );`,
          `    driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();`,
        ]
      : [`    driver = await new Builder().forBrowser('chrome').build();`]),
    `  });`,
    ``,
    `  after(async function () {`,
    `    if (driver) {`,
    `      await driver.quit();`,
    `    }`,
    `  });`,
    ``,
    `  async function waitVisible(locator, timeoutMs = 5000) {`,
    `    const el = await driver.wait(until.elementLocated(locator), timeoutMs);`,
    `    await driver.wait(until.elementIsVisible(el), timeoutMs);`,
    `    return el;`,
    `  }`,
    ``,
    `  it(${escapeJsString(suite.description || suite.name)}, async function () {`,
  ];

  const hasOpenStep = activeSteps.some((s) => s.action === 'open');
  if (!hasOpenStep) {
    lines.push(`    await driver.get(BASE_URL);`);
  }

  activeSteps.forEach((step, idx) => {
    const { strategy, locator } = resolveStepLocator(step);
    const byExpr = toNodeBy(strategy, locator);
    const timeout = step.timeoutMs || 5000;
    const varName = `el${idx + 1}`;

    lines.push(`    // Step ${idx + 1}: ${step.action} (${step.targetLabel})`);

    switch (step.action) {
      case 'open': {
        const stepUrl = resolveFullUrl(step.value || suite.targetUrl, baseOrigin);
        lines.push(`    await driver.get(${escapeJsString(stepUrl)});`);
        break;
      }
      case 'waitForElement': {
        lines.push(`    await waitVisible(${byExpr}, ${timeout});`);
        break;
      }
      case 'click': {
        lines.push(`    const ${varName} = await waitVisible(${byExpr}, ${timeout});`);
        lines.push(`    await ${varName}.click();`);
        break;
      }
      case 'type': {
        lines.push(`    const ${varName} = await waitVisible(${byExpr}, ${timeout});`);
        lines.push(`    await ${varName}.clear();`);
        lines.push(`    await ${varName}.sendKeys(${escapeJsString(step.value)});`);
        break;
      }
      case 'select': {
        lines.push(`    const ${varName} = await waitVisible(${byExpr}, ${timeout});`);
        lines.push(
          `    const opt${idx + 1} = await ${varName}.findElement(By.css(${escapeJsString(`option[value="${step.value.replace(/"/g, '\\"')}"]`)}));`
        );
        lines.push(`    await opt${idx + 1}.click();`);
        break;
      }
      case 'check': {
        const shouldCheck = step.value.toLowerCase() !== 'false';
        lines.push(`    const ${varName} = await waitVisible(${byExpr}, ${timeout});`);
        lines.push(`    const isChecked${idx + 1} = await ${varName}.isSelected();`);
        lines.push(`    if (isChecked${idx + 1} !== ${shouldCheck}) {`);
        lines.push(`      await ${varName}.click();`);
        lines.push(`    }`);
        break;
      }
      case 'pressKey': {
        const keyMap: Record<string, string> = {
          Enter: 'Key.ENTER',
          Tab: 'Key.TAB',
          Escape: 'Key.ESCAPE',
        };
        const keyExpr = keyMap[step.value] || escapeJsString(step.value || 'Enter');
        lines.push(`    const ${varName} = await waitVisible(${byExpr}, ${timeout});`);
        lines.push(`    await ${varName}.sendKeys(${keyExpr});`);
        break;
      }
      case 'assertVisible': {
        lines.push(`    const ${varName} = await waitVisible(${byExpr}, ${timeout});`);
        lines.push(`    assert.equal(await ${varName}.isDisplayed(), true);`);
        break;
      }
      case 'assertText': {
        const expected = step.expectedResult || step.value;
        lines.push(`    const ${varName} = await waitVisible(${byExpr}, ${timeout});`);
        lines.push(`    const actualText${idx + 1} = (await ${varName}.getText()).trim();`);
        lines.push(`    assert.ok(actualText${idx + 1}.includes(${escapeJsString(expected)}), \`Expected text containing ${expected}, got \${actualText${idx + 1}}\`);`);
        break;
      }
      case 'assertValue': {
        const expected = step.expectedResult || step.value;
        lines.push(`    const ${varName} = await waitVisible(${byExpr}, ${timeout});`);
        lines.push(`    const actualVal${idx + 1} = await ${varName}.getAttribute('value');`);
        lines.push(`    assert.equal(actualVal${idx + 1}, ${escapeJsString(expected)});`);
        break;
      }
      case 'assertUrl': {
        const expected = step.expectedResult || step.value;
        lines.push(`    const currentUrl${idx + 1} = await driver.getCurrentUrl();`);
        lines.push(`    assert.ok(currentUrl${idx + 1}.includes(${escapeJsString(expected)}));`);
        break;
      }
    }
  });

  lines.push(`  });`);
  lines.push(`});`);
  return lines.join('\n');
}

function generatePythonPytest(suite: TestSuite, baseOrigin: string, headless: boolean): string {
  const activeSteps = suite.steps.filter((s) => s.enabled);
  const startUrl = resolveFullUrl(suite.targetUrl, baseOrigin);
  const fnName = `test_${snakeCase(suite.name)}`;

  const lines: string[] = [
    `# Framework: Pytest + selenium (Python${headless ? ' · Headless' : ''})`,
    `# Install: pip install selenium pytest`,
    `# Run: pytest -v test_${snakeCase(suite.name)}.py`,
    ``,
    `import os`,
    `import pytest`,
    `from selenium import webdriver`,
    `from selenium.webdriver.common.by import By`,
    `from selenium.webdriver.common.keys import Keys`,
    `from selenium.webdriver.support.ui import WebDriverWait, Select`,
    `from selenium.webdriver.support import expected_conditions as EC`,
    ``,
    `BASE_URL = os.getenv("TARGET_URL", ${escapePyString(startUrl)})`,
    ``,
    ``,
    `@pytest.fixture`,
    `def driver():`,
    `    options = webdriver.ChromeOptions()`,
    ...(headless
      ? [
          `    options.add_argument("--headless=new")`,
          `    options.add_argument("--window-size=1440,900")`,
          `    options.add_argument("--disable-gpu")`,
          `    options.add_argument("--no-sandbox")`,
        ]
      : []),
    `    browser = webdriver.Chrome(options=options)`,
    ...(headless ? [] : [`    browser.maximize_window()`]),
    `    yield browser`,
    `    browser.quit()`,
    ``,
    ``,
    `def ${fnName}(driver):`,
    `    """${suite.testCaseId}: ${suite.name}"""`,
  ];

  if (!activeSteps.some((s) => s.action === 'open')) {
    lines.push(`    driver.get(BASE_URL)`);
  }

  activeSteps.forEach((step, idx) => {
    const { strategy, locator } = resolveStepLocator(step);
    const byTuple = toPythonBy(strategy, locator);
    const timeoutSec = Math.max(1, Math.round((step.timeoutMs || 5000) / 1000));
    const varName = `el_${idx + 1}`;

    lines.push(`    # Step ${idx + 1}: ${step.action} (${step.targetLabel})`);

    switch (step.action) {
      case 'open': {
        const stepUrl = resolveFullUrl(step.value || suite.targetUrl, baseOrigin);
        lines.push(`    driver.get(${escapePyString(stepUrl)})`);
        break;
      }
      case 'waitForElement': {
        lines.push(`    WebDriverWait(driver, ${timeoutSec}).until(EC.visibility_of_element_located(${byTuple}))`);
        break;
      }
      case 'click': {
        lines.push(`    ${varName} = WebDriverWait(driver, ${timeoutSec}).until(EC.element_to_be_clickable(${byTuple}))`);
        lines.push(`    ${varName}.click()`);
        break;
      }
      case 'type': {
        lines.push(`    ${varName} = WebDriverWait(driver, ${timeoutSec}).until(EC.visibility_of_element_located(${byTuple}))`);
        lines.push(`    ${varName}.clear()`);
        lines.push(`    ${varName}.send_keys(${escapePyString(step.value)})`);
        break;
      }
      case 'select': {
        lines.push(`    ${varName} = WebDriverWait(driver, ${timeoutSec}).until(EC.visibility_of_element_located(${byTuple}))`);
        lines.push(`    Select(${varName}).select_by_value(${escapePyString(step.value)})`);
        break;
      }
      case 'check': {
        const shouldCheck = step.value.toLowerCase() !== 'false';
        lines.push(`    ${varName} = WebDriverWait(driver, ${timeoutSec}).until(EC.element_to_be_clickable(${byTuple}))`);
        lines.push(`    if ${varName}.is_selected() != ${shouldCheck ? 'True' : 'False'}:`);
        lines.push(`        ${varName}.click()`);
        break;
      }
      case 'pressKey': {
        const keyMap: Record<string, string> = {
          Enter: 'Keys.ENTER',
          Tab: 'Keys.TAB',
          Escape: 'Keys.ESCAPE',
        };
        const keyExpr = keyMap[step.value] || escapePyString(step.value || 'Enter');
        lines.push(`    ${varName} = WebDriverWait(driver, ${timeoutSec}).until(EC.visibility_of_element_located(${byTuple}))`);
        lines.push(`    ${varName}.send_keys(${keyExpr})`);
        break;
      }
      case 'assertVisible': {
        lines.push(`    ${varName} = WebDriverWait(driver, ${timeoutSec}).until(EC.visibility_of_element_located(${byTuple}))`);
        lines.push(`    assert ${varName}.is_displayed()`);
        break;
      }
      case 'assertText': {
        const expected = step.expectedResult || step.value;
        lines.push(`    ${varName} = WebDriverWait(driver, ${timeoutSec}).until(EC.visibility_of_element_located(${byTuple}))`);
        lines.push(`    assert ${escapePyString(expected)} in ${varName}.text.strip()`);
        break;
      }
      case 'assertValue': {
        const expected = step.expectedResult || step.value;
        lines.push(`    ${varName} = WebDriverWait(driver, ${timeoutSec}).until(EC.visibility_of_element_located(${byTuple}))`);
        lines.push(`    assert ${varName}.get_attribute("value") == ${escapePyString(expected)}`);
        break;
      }
      case 'assertUrl': {
        const expected = step.expectedResult || step.value;
        lines.push(`    assert ${escapePyString(expected)} in driver.current_url`);
        break;
      }
    }
  });

  return lines.join('\n');
}

function generateJavaJunit5(suite: TestSuite, baseOrigin: string, headless: boolean): string {
  const activeSteps = suite.steps.filter((s) => s.enabled);
  const startUrl = resolveFullUrl(suite.targetUrl, baseOrigin);
  const className = `${slugifyIdentifier(suite.name)}Test`;

  const lines: string[] = [
    `// Framework: JUnit 5 + Selenium Java${headless ? ' · Headless' : ''}`,
    `// Dependencies: org.seleniumhq.selenium:selenium-java + org.junit.jupiter:junit-jupiter`,
    `// Run: mvn test -Dtest=${className}`,
    ``,
    `import org.junit.jupiter.api.*;`,
    `import org.openqa.selenium.*;`,
    `import org.openqa.selenium.chrome.ChromeDriver;`,
    ...(headless ? [`import org.openqa.selenium.chrome.ChromeOptions;`] : []),
    `import org.openqa.selenium.support.ui.*;`,
    `import java.time.Duration;`,
    ``,
    `public class ${className} {`,
    `    private WebDriver driver;`,
    `    private static final String BASE_URL = System.getenv().getOrDefault("TARGET_URL", ${escapeJavaString(startUrl)});`,
    ``,
    `    @BeforeEach`,
    `    void setUp() {`,
    ...(headless
      ? [
          `        ChromeOptions options = new ChromeOptions();`,
          `        options.addArguments("--headless=new", "--window-size=1440,900", "--disable-gpu", "--no-sandbox");`,
          `        driver = new ChromeDriver(options);`,
        ]
      : [
          `        driver = new ChromeDriver();`,
          `        driver.manage().window().maximize();`,
        ]),
    `    }`,
    ``,
    `    @AfterEach`,
    `    void tearDown() {`,
    `        if (driver != null) {`,
    `            driver.quit();`,
    `        }`,
    `    }`,
    ``,
    `    private WebElement waitVisible(By locator, long timeoutSeconds) {`,
    `        WebDriverWait wait = new WebDriverWait(driver, Duration.ofSeconds(timeoutSeconds));`,
    `        return wait.until(ExpectedConditions.visibilityOfElementLocated(locator));`,
    `    }`,
    ``,
    `    @Test`,
    `    @DisplayName(${escapeJavaString(`${suite.testCaseId}: ${suite.name}`)})`,
    `    void runAutomatedFlow() {`,
  ];

  if (!activeSteps.some((s) => s.action === 'open')) {
    lines.push(`        driver.get(BASE_URL);`);
  }

  activeSteps.forEach((step, idx) => {
    const { strategy, locator } = resolveStepLocator(step);
    const byExpr = toJavaBy(strategy, locator);
    const timeoutSec = Math.max(1, Math.round((step.timeoutMs || 5000) / 1000));
    const varName = `el${idx + 1}`;

    lines.push(`        // Step ${idx + 1}: ${step.action} (${step.targetLabel})`);

    switch (step.action) {
      case 'open': {
        const stepUrl = resolveFullUrl(step.value || suite.targetUrl, baseOrigin);
        lines.push(`        driver.get(${escapeJavaString(stepUrl)});`);
        break;
      }
      case 'waitForElement': {
        lines.push(`        waitVisible(${byExpr}, ${timeoutSec});`);
        break;
      }
      case 'click': {
        lines.push(`        WebElement ${varName} = waitVisible(${byExpr}, ${timeoutSec});`);
        lines.push(`        ${varName}.click();`);
        break;
      }
      case 'type': {
        lines.push(`        WebElement ${varName} = waitVisible(${byExpr}, ${timeoutSec});`);
        lines.push(`        ${varName}.clear();`);
        lines.push(`        ${varName}.sendKeys(${escapeJavaString(step.value)});`);
        break;
      }
      case 'select': {
        lines.push(`        WebElement ${varName} = waitVisible(${byExpr}, ${timeoutSec});`);
        lines.push(`        new Select(${varName}).selectByValue(${escapeJavaString(step.value)});`);
        break;
      }
      case 'check': {
        const shouldCheck = step.value.toLowerCase() !== 'false';
        lines.push(`        WebElement ${varName} = waitVisible(${byExpr}, ${timeoutSec});`);
        lines.push(`        if (${varName}.isSelected() != ${shouldCheck}) {`);
        lines.push(`            ${varName}.click();`);
        lines.push(`        }`);
        break;
      }
      case 'pressKey': {
        const keyMap: Record<string, string> = {
          Enter: 'Keys.ENTER',
          Tab: 'Keys.TAB',
          Escape: 'Keys.ESCAPE',
        };
        const keyExpr = keyMap[step.value] || escapeJavaString(step.value || 'Enter');
        lines.push(`        WebElement ${varName} = waitVisible(${byExpr}, ${timeoutSec});`);
        lines.push(`        ${varName}.sendKeys(${keyExpr});`);
        break;
      }
      case 'assertVisible': {
        lines.push(`        WebElement ${varName} = waitVisible(${byExpr}, ${timeoutSec});`);
        lines.push(`        Assertions.assertTrue(${varName}.isDisplayed());`);
        break;
      }
      case 'assertText': {
        const expected = step.expectedResult || step.value;
        lines.push(`        WebElement ${varName} = waitVisible(${byExpr}, ${timeoutSec});`);
        lines.push(`        String actualText${idx + 1} = ${varName}.getText().trim();`);
        lines.push(`        Assertions.assertTrue(actualText${idx + 1}.contains(${escapeJavaString(expected)}), "Expected text containing: " + ${escapeJavaString(expected)});`);
        break;
      }
      case 'assertValue': {
        const expected = step.expectedResult || step.value;
        lines.push(`        WebElement ${varName} = waitVisible(${byExpr}, ${timeoutSec});`);
        lines.push(`        Assertions.assertEquals(${escapeJavaString(expected)}, ${varName}.getAttribute("value"));`);
        break;
      }
      case 'assertUrl': {
        const expected = step.expectedResult || step.value;
        lines.push(`        Assertions.assertTrue(driver.getCurrentUrl().contains(${escapeJavaString(expected)}));`);
        break;
      }
    }
  });

  lines.push(`    }`);
  lines.push(`}`);
  return lines.join('\n');
}

export function generateSeleniumScript(
  suite: TestSuite,
  language: SeleniumLanguage,
  baseOrigin: string,
  options?: { headless?: boolean }
): { code: string; filename: string; runCommand: string } {
  const headless = Boolean(options?.headless);
  const baseSlug = snakeCase(suite.name);
  if (language === 'nodejs') {
    return {
      code: generateNodeMocha(suite, baseOrigin, headless),
      filename: `${baseSlug}.spec.js`,
      runCommand: `npx mocha ${baseSlug}.spec.js`,
    };
  }
  if (language === 'python') {
    return {
      code: generatePythonPytest(suite, baseOrigin, headless),
      filename: `test_${baseSlug}.py`,
      runCommand: `pytest -v test_${baseSlug}.py`,
    };
  }
  const javaClass = `${slugifyIdentifier(suite.name)}Test`;
  return {
    code: generateJavaJunit5(suite, baseOrigin, headless),
    filename: `${javaClass}.java`,
    runCommand: `mvn test -Dtest=${javaClass}`,
  };
}
