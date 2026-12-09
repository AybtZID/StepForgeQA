export function getRecorderBridgeScript(options: {
  initialTargetUrl: string;
  targetKind: 'record' | 'runner' | 'headless';
}): string {
  const configJson = JSON.stringify({
    initialTargetUrl: options.initialTargetUrl,
    targetKind: options.targetKind,
  });

  return `<script data-stepforge-bridge="true">
(function() {
  if (window.__stepforgeBridgeLoaded) return;
  window.__stepforgeBridgeLoaded = true;

  var CONFIG = ${configJson};
  var CHANNEL = 'stepforge-qa';
  var STORAGE_MODE_KEY = 'stepforge_record_mode';
  var STORAGE_COUNT_KEY = 'stepforge_record_count';

  function readSavedMode() {
    if (CONFIG.targetKind === 'runner') return 'replay';
    if (CONFIG.targetKind !== 'record') return 'idle';
    try {
      var m = sessionStorage.getItem(STORAGE_MODE_KEY);
      if (m === 'record' || m === 'assert' || m === 'idle') return m;
    } catch (e) {}
    return 'idle';
  }

  function readSavedCount() {
    if (CONFIG.targetKind !== 'record') return 0;
    try {
      var n = Number(sessionStorage.getItem(STORAGE_COUNT_KEY));
      return Number.isFinite(n) && n >= 0 ? n : 0;
    } catch (e) {}
    return 0;
  }

  function saveWindowState(nextMode, nextCount) {
    if (CONFIG.targetKind !== 'record') return;
    try {
      if (nextMode !== undefined) {
        sessionStorage.setItem(STORAGE_MODE_KEY, nextMode === 'replay' ? 'idle' : nextMode);
      }
      if (nextCount !== undefined) {
        sessionStorage.setItem(STORAGE_COUNT_KEY, String(nextCount));
      }
    } catch (e) {}
  }

  var mode = readSavedMode();
  var modeBeforeAssert = 'idle';
  var capturedCount = readSavedCount();
  var runnerStatusText = 'Automation Runner ready...';
  var pendingInput = null;
  var inputTimer = null;
  var isNavigating = false;
  var bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;

  var spyBox = null;
  var spyLabel = null;
  var highlightBox = null;
  var barHost = null;
  var recBtn = null;
  var assertBtn = null;
  var statusTxt = null;

  function ensureOverlays() {
    var root = document.body || document.documentElement;
    if (!root) return;
    if (!spyBox) {
      spyBox = document.createElement('div');
      spyBox.setAttribute('data-stepforge-ui', 'true');
      spyBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #2563EB;background:rgba(37,99,235,0.08);border-radius:4px;display:none;transition:all 80ms ease-out;';
      spyLabel = document.createElement('div');
      spyLabel.setAttribute('data-stepforge-ui', 'true');
      spyLabel.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;background:#0F172A;color:#F8FAFC;font:500 11px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;padding:3px 7px;border-radius:4px;display:none;max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 12px rgba(15,23,42,0.25);';
      root.appendChild(spyBox);
      root.appendChild(spyLabel);
    }
    if (!highlightBox) {
      highlightBox = document.createElement('div');
      highlightBox.setAttribute('data-stepforge-ui', 'true');
      highlightBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #16A34A;background:rgba(22,163,74,0.12);border-radius:4px;display:none;';
      root.appendChild(highlightBox);
    }
  }

  function renderFloatingBar() {
    if (CONFIG.targetKind === 'headless' || window.self !== window.top) return;
    var mountTarget = document.documentElement || document.body;
    if (!mountTarget) return;

    if (!barHost) {
      barHost = document.createElement('div');
      barHost.setAttribute('data-stepforge-ui', 'true');
      barHost.style.cssText = 'all:initial;display:block;position:fixed;top:12px;right:12px;z-index:2147483647;';

      var shadow = barHost.attachShadow ? barHost.attachShadow({ mode: 'open' }) : null;
      var container = document.createElement('div');
      container.setAttribute('data-stepforge-ui', 'true');
      container.style.cssText = 'display:flex;align-items:center;gap:6px;background:#0F172A;color:#F8FAFC;padding:6px 10px;border-radius:8px;box-shadow:0 8px 24px rgba(15,23,42,0.28);font:500 12px/1.2 system-ui,-apple-system,sans-serif;border:1px solid #334155;';

      if (CONFIG.targetKind === 'runner') {
        var runnerBadge = document.createElement('span');
        runnerBadge.textContent = 'StepForge Runner';
        runnerBadge.style.cssText = 'font-weight:700;font-size:11px;color:#38BDF8;margin-right:4px;white-space:nowrap;';

        statusTxt = document.createElement('span');
        statusTxt.style.cssText = 'font-size:11px;color:#E2E8F0;font-variant-numeric:tabular-nums;white-space:nowrap;max-width:340px;overflow:hidden;text-overflow:ellipsis;';

        container.appendChild(runnerBadge);
        container.appendChild(statusTxt);
      } else {
        var brand = document.createElement('span');
        brand.textContent = 'Recorder';
        brand.style.cssText = 'font-weight:700;font-size:11px;color:#E2E8F0;margin-right:4px;white-space:nowrap;';

        recBtn = document.createElement('button');
        recBtn.type = 'button';
        recBtn.style.cssText = 'border:0;border-radius:5px;padding:5px 10px;font:600 11px/1 system-ui,-apple-system,sans-serif;cursor:pointer;white-space:nowrap;';
        recBtn.onclick = function() {
          var next = mode === 'record' ? 'idle' : 'record';
          setBridgeMode(next, true);
        };

        assertBtn = document.createElement('button');
        assertBtn.type = 'button';
        assertBtn.style.cssText = 'border:1px solid #475569;border-radius:5px;padding:5px 10px;font:600 11px/1 system-ui,-apple-system,sans-serif;cursor:pointer;white-space:nowrap;';
        assertBtn.onclick = function() {
          if (mode === 'assert') {
            setBridgeMode(modeBeforeAssert === 'record' ? 'record' : 'idle', true);
          } else {
            modeBeforeAssert = mode === 'record' ? 'record' : 'idle';
            setBridgeMode('assert', true);
          }
        };

        var reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.textContent = 'Reload';
        reloadBtn.style.cssText = 'border:1px solid #475569;background:transparent;color:#CBD5E1;border-radius:5px;padding:5px 8px;font:500 11px/1 system-ui,-apple-system,sans-serif;cursor:pointer;white-space:nowrap;';
        reloadBtn.onclick = function() {
          window.location.href = '/api/proxy?url=' + encodeURIComponent(getLogicalUrl()) + '&sf_target=' + CONFIG.targetKind;
        };

        statusTxt = document.createElement('span');
        statusTxt.style.cssText = 'font-size:11px;color:#94A3B8;margin-left:2px;font-variant-numeric:tabular-nums;white-space:nowrap;';

        container.appendChild(brand);
        container.appendChild(recBtn);
        container.appendChild(assertBtn);
        container.appendChild(reloadBtn);
        container.appendChild(statusTxt);
      }

      if (shadow) {
        shadow.appendChild(container);
      } else {
        barHost.appendChild(container);
      }
      mountTarget.appendChild(barHost);
    }
    updateFloatingBarUI();
  }

  function updateFloatingBarUI() {
    if (!barHost) return;
    if (CONFIG.targetKind === 'runner') {
      if (statusTxt) {
        statusTxt.textContent = runnerStatusText;
      }
      return;
    }
    if (recBtn) {
      recBtn.textContent = mode === 'record' ? 'Stop Rec' : 'Record';
      recBtn.style.background = mode === 'record' ? '#DC2626' : '#2563EB';
      recBtn.style.color = '#FFFFFF';
    }
    if (assertBtn) {
      assertBtn.textContent = mode === 'assert' ? 'Click Target...' : 'Assert Element';
      assertBtn.style.background = mode === 'assert' ? '#2563EB' : 'transparent';
      assertBtn.style.borderColor = mode === 'assert' ? '#2563EB' : '#475569';
      assertBtn.style.color = mode === 'assert' ? '#FFFFFF' : '#E2E8F0';
    }
    if (statusTxt) {
      statusTxt.textContent = mode === 'replay' ? 'Replaying...' : (capturedCount + ' captured');
    }
  }

  function isStepforgeUi(el) {
    if (!el) return false;
    if (el === barHost) return true;
    return !!(el.closest && el.closest('[data-stepforge-ui="true"]'));
  }

  function getLogicalUrl() {
    if (window.__stepforgeCurrentUrl) return window.__stepforgeCurrentUrl;
    try {
      var u = new URL(window.location.href);
      var target = u.searchParams.get('url');
      if (target) return target;
      return new URL(window.location.pathname + window.location.search + window.location.hash, CONFIG.initialTargetUrl).toString();
    } catch (e) {}
    return CONFIG.initialTargetUrl;
  }

  var msgSeq = 0;
  function postToStudio(payload) {
    msgSeq += 1;
    var msg = Object.assign({
      channel: CHANNEL,
      targetKind: CONFIG.targetKind,
      msgId: Date.now().toString(36) + '-' + msgSeq + '-' + Math.random().toString(36).slice(2, 6)
    }, payload);
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, '*');
      }
    } catch (e) {}
    try {
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(msg, '*');
      }
    } catch (e) {}
    try {
      if (bc) {
        bc.postMessage(msg);
      }
    } catch (e) {}
  }

  function setBridgeMode(nextMode, notifyStudio) {
    flushPendingInput();
    mode = nextMode || 'idle';
    saveWindowState(mode, undefined);
    if (mode !== 'assert' && spyBox && spyLabel) {
      spyBox.style.display = 'none';
      spyLabel.style.display = 'none';
    }
    updateFloatingBarUI();
    if (notifyStudio) {
      postToStudio({ type: 'MODE_SYNC', mode: mode });
    }
  }

  function cssEscapeVal(val) {
    if (window.CSS && CSS.escape) return CSS.escape(val);
    return String(val).replace(/["\\\\]/g, '\\\\$&');
  }

  function attrEscape(val) {
    return String(val).replace(/\\\\/g, '\\\\\\\\').replace(/"/g, '\\\\"');
  }

  function isLikelyDynamicId(id) {
    if (!id) return true;
    if (/^[0-9]+$/.test(id)) return true;
    if (/[0-9a-f]{8,}/i.test(id)) return true;
    if (/^:r[0-9a-z]+:$/i.test(id)) return true;
    return false;
  }

  function getUniqueCss(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id && !isLikelyDynamicId(el.id)) {
      var byId = '#' + cssEscapeVal(el.id);
      try {
        if (document.querySelectorAll(byId).length === 1) return byId;
      } catch (e) {}
    }

    var parts = [];
    var curr = el;
    while (curr && curr.nodeType === 1 && curr !== document.documentElement) {
      var tag = curr.tagName.toLowerCase();
      if (curr.id && !isLikelyDynamicId(curr.id)) {
        parts.unshift('#' + cssEscapeVal(curr.id));
        break;
      }
      var part = tag;
      var testId = curr.getAttribute('data-testid') || curr.getAttribute('data-test') || curr.getAttribute('data-qa');
      if (testId) {
        var attrName = curr.hasAttribute('data-testid') ? 'data-testid' : (curr.hasAttribute('data-test') ? 'data-test' : 'data-qa');
        part = tag + '[' + attrName + '="' + attrEscape(testId) + '"]';
        parts.unshift(part);
        break;
      }
      if (curr.parentElement) {
        var siblings = Array.prototype.filter.call(curr.parentElement.children, function(child) {
          return child.tagName === curr.tagName;
        });
        if (siblings.length > 1) {
          var idx = siblings.indexOf(curr) + 1;
          part += ':nth-of-type(' + idx + ')';
        }
      }
      parts.unshift(part);
      var candidate = parts.join(' > ');
      try {
        if (document.querySelectorAll(candidate).length === 1) return candidate;
      } catch (e) {}
      curr = curr.parentElement;
    }
    return parts.join(' > ') || el.tagName.toLowerCase();
  }

  function getXpath(el) {
    if (!el || el.nodeType !== 1) return '';
    var testId = el.getAttribute('data-testid');
    if (testId) return '//*[@data-testid="' + testId.replace(/"/g, '') + '"]';
    if (el.id && !isLikelyDynamicId(el.id)) return '//*[@id="' + el.id.replace(/"/g, '') + '"]';
    var tag = el.tagName.toLowerCase();
    var text = (el.innerText || el.textContent || '').trim().replace(/\\s+/g, ' ');
    if ((tag === 'button' || tag === 'a' || tag === 'h1' || tag === 'h2' || tag === 'label') && text && text.length <= 40 && text.indexOf('"') === -1) {
      var textXpath = '//' + tag + '[normalize-space()="' + text + '"]';
      try {
        var snap = document.evaluate(textXpath, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
        if (snap.snapshotLength === 1) return textXpath;
      } catch (e) {}
    }

    var segs = [];
    var curr = el;
    while (curr && curr.nodeType === 1) {
      if (curr.id && !isLikelyDynamicId(curr.id)) {
        segs.unshift('//*[@id="' + curr.id.replace(/"/g, '') + '"]');
        break;
      }
      var cTag = curr.tagName.toLowerCase();
      var sibs = curr.parentElement
        ? Array.prototype.filter.call(curr.parentElement.children, function(s) { return s.tagName === curr.tagName; })
        : [curr];
      var pos = sibs.indexOf(curr) + 1;
      segs.unshift(sibs.length > 1 ? cTag + '[' + pos + ']' : cTag);
      curr = curr.parentElement;
    }
    return (segs[0] && segs[0].indexOf('//*') === 0 ? '' : '//') + segs.join('/');
  }

  function buildLocators(el) {
    var locators = {};
    var testId = el.getAttribute('data-testid') || el.getAttribute('data-test') || el.getAttribute('data-qa');
    if (testId) {
      var attr = el.hasAttribute('data-testid') ? 'data-testid' : (el.hasAttribute('data-test') ? 'data-test' : 'data-qa');
      locators.testid = '[' + attr + '="' + attrEscape(testId) + '"]';
    }
    if (el.id && !isLikelyDynamicId(el.id)) {
      locators.id = el.id;
    }
    var nameAttr = el.getAttribute('name');
    if (nameAttr) {
      locators.name = nameAttr;
    } else if (el.getAttribute('aria-label')) {
      locators.css = '[aria-label="' + attrEscape(el.getAttribute('aria-label')) + '"]';
    }
    var css = getUniqueCss(el);
    if (!locators.css || css) locators.css = css;
    locators.xpath = getXpath(el);

    var activeStrategy = 'css';
    if (locators.testid) activeStrategy = 'testid';
    else if (locators.id) activeStrategy = 'id';
    else if (locators.name) activeStrategy = 'name';
    else if (locators.css) activeStrategy = 'css';
    else activeStrategy = 'xpath';

    return { locators: locators, activeStrategy: activeStrategy };
  }

  function getTargetLabel(el) {
    if (!el) return 'Element';
    var aria = el.getAttribute('aria-label');
    if (aria) return aria.trim().slice(0, 50);
    if (el.id) {
      var lbl = document.querySelector('label[for="' + cssEscapeVal(el.id) + '"]');
      if (lbl && lbl.textContent) return lbl.textContent.trim().slice(0, 50);
    }
    var placeholder = el.getAttribute('placeholder');
    if (placeholder) return placeholder.trim().slice(0, 50);
    var txt = (el.innerText || el.textContent || '').trim().replace(/\\s+/g, ' ');
    if (txt) return txt.slice(0, 50);
    var name = el.getAttribute('name');
    if (name) return name.slice(0, 50);
    return el.tagName.toLowerCase();
  }

  function findInteractiveTarget(el) {
    if (!el || el.nodeType !== 1) return el;
    var interactive = el.closest('button, a, input, select, textarea, label, [role="button"], [data-testid]');
    return interactive || el;
  }

  function emitRecorded(payload) {
    capturedCount += 1;
    saveWindowState(undefined, capturedCount);
    updateFloatingBarUI();
    postToStudio(payload);
  }

  function flushPendingInput() {
    if (!pendingInput) return;
    var data = pendingInput;
    pendingInput = null;
    if (inputTimer) {
      clearTimeout(inputTimer);
      inputTimer = null;
    }
    var built = buildLocators(data.el);
    emitRecorded({
      type: 'RECORDED_ACTION',
      action: 'type',
      targetLabel: getTargetLabel(data.el),
      activeStrategy: built.activeStrategy,
      locators: built.locators,
      value: data.value,
      expectedResult: 'Field accepts "' + data.value + '"',
      url: getLogicalUrl()
    });
  }

  function resolveElement(strategy, locator) {
    if (!locator) return null;
    try {
      if (strategy === 'id') {
        return document.getElementById(locator) || document.querySelector('#' + cssEscapeVal(locator));
      }
      if (strategy === 'name') {
        return document.querySelector('[name="' + attrEscape(locator) + '"]');
      }
      if (strategy === 'testid') {
        if (locator.charAt(0) === '[') return document.querySelector(locator);
        return document.querySelector('[data-testid="' + attrEscape(locator) + '"], [data-test="' + attrEscape(locator) + '"], [data-qa="' + attrEscape(locator) + '"]');
      }
      if (strategy === 'xpath') {
        var res = document.evaluate(locator, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
        return res.singleNodeValue;
      }
      return document.querySelector(locator);
    } catch (e) {
      return null;
    }
  }

  function isVisible(el, allowZeroOpacity) {
    if (!el) return false;
    var style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (!allowZeroOpacity && style.opacity === '0') return false;
    var rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return true;
    if (allowZeroOpacity && el.parentElement) {
      var pRect = el.parentElement.getBoundingClientRect();
      return pRect.width > 0 && pRect.height > 0;
    }
    return false;
  }

  function resolveWithFallbacks(step, allowFallback, allowZeroOpacity) {
    var primaryStrategy = step.activeStrategy || 'css';
    var primaryLocator = (step.locators && step.locators[primaryStrategy]) || step.locator || '';
    var primaryEl = resolveElement(primaryStrategy, primaryLocator);
    if (primaryEl && isVisible(primaryEl, allowZeroOpacity)) return primaryEl;

    if (allowFallback && step.locators) {
      var order = ['testid', 'id', 'name', 'css', 'xpath'];
      for (var i = 0; i < order.length; i++) {
        var strat = order[i];
        if (strat === primaryStrategy) continue;
        var loc = step.locators[strat];
        if (!loc) continue;
        var candidate = resolveElement(strat, loc);
        if (candidate && isVisible(candidate, allowZeroOpacity)) return candidate;
      }
    }
    return null;
  }

  function waitFor(step, timeoutMs) {
    var total = timeoutMs || 5000;
    var startedAt = Date.now();
    var deadline = startedAt + total;
    var fallbackAfter = startedAt + Math.min(1200, Math.floor(total * 0.4));
    var allowZeroOpacity = step.action === 'check' || step.action === 'click';
    var primaryStrategy = step.activeStrategy || 'css';
    var primaryLocator = (step.locators && step.locators[primaryStrategy]) || step.locator || '';

    return new Promise(function(resolve, reject) {
      function check() {
        var now = Date.now();
        var el = resolveWithFallbacks(step, now >= fallbackAfter, allowZeroOpacity);
        if (el) return resolve(el);
        if (now >= deadline) {
          return reject(new Error('Element not found or not visible (' + primaryStrategy + ': ' + primaryLocator + ')'));
        }
        setTimeout(check, 100);
      }
      check();
    });
  }

  function flashElement(el, color) {
    if (CONFIG.targetKind === 'headless') return;
    ensureOverlays();
    if (!highlightBox || !el) return;
    var rect = el.getBoundingClientRect();
    highlightBox.style.borderColor = color || '#16A34A';
    highlightBox.style.background = color === '#DC2626' ? 'rgba(220,38,38,0.12)' : 'rgba(22,163,74,0.12)';
    highlightBox.style.top = rect.top + 'px';
    highlightBox.style.left = rect.left + 'px';
    highlightBox.style.width = rect.width + 'px';
    highlightBox.style.height = rect.height + 'px';
    highlightBox.style.display = 'block';
    setTimeout(function() {
      if (highlightBox) highlightBox.style.display = 'none';
    }, 550);
  }

  function setNativeValue(el, value) {
    if (el.isContentEditable) {
      el.textContent = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    var proto = el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    var desc = Object.getOwnPropertyDescriptor(proto, 'value');
    if (desc && desc.set) {
      desc.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function executeStep(step) {
    var t0 = performance.now();
    var timeout = Number(step.timeoutMs) || 5000;
    var strategy = step.activeStrategy || 'css';
    var locator = (step.locators && step.locators[strategy]) || step.locator || '';
    isNavigating = false;

    try {
      if (step.action === 'assertUrl') {
        var currentUrl = getLogicalUrl();
        var expectedUrl = step.expectedResult || step.value || '';
        if (!currentUrl.includes(expectedUrl)) {
          throw new Error('Expected URL to include "' + expectedUrl + '", got "' + currentUrl + '"');
        }
        return { status: 'passed', actualValue: currentUrl, durationMs: Math.round(performance.now() - t0) };
      }

      if (step.action === 'waitForElement') {
        var waited = await waitFor(step, timeout);
        flashElement(waited, '#16A34A');
        return { status: 'passed', actualValue: 'Element visible', durationMs: Math.round(performance.now() - t0) };
      }

      var el = await waitFor(step, timeout);
      try {
        el.scrollIntoView({ block: 'center' });
      } catch (scrollErr) {}
      flashElement(el, '#16A34A');

      if (step.action === 'click') {
        if (typeof el.focus === 'function') el.focus();
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
        el.click();
        await new Promise(function(r) { setTimeout(r, 120); });
        return {
          status: 'passed',
          actualValue: 'Clicked ' + (step.targetLabel || locator),
          durationMs: Math.round(performance.now() - t0),
          navigated: isNavigating
        };
      }

      if (step.action === 'type') {
        if (typeof el.focus === 'function') el.focus();
        setNativeValue(el, step.value || '');
        return { status: 'passed', actualValue: 'Typed "' + (step.value || '') + '"', durationMs: Math.round(performance.now() - t0) };
      }

      if (step.action === 'select') {
        var targetVal = step.value || '';
        var matched = false;
        if (el.options) {
          for (var i = 0; i < el.options.length; i++) {
            if (el.options[i].value === targetVal || el.options[i].text.trim() === targetVal) {
              el.value = el.options[i].value;
              matched = true;
              break;
            }
          }
        }
        if (!matched) el.value = targetVal;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return { status: 'passed', actualValue: 'Selected "' + el.value + '"', durationMs: Math.round(performance.now() - t0) };
      }

      if (step.action === 'check') {
        var shouldCheck = String(step.value).toLowerCase() !== 'false';
        if (el.checked !== shouldCheck) {
          el.click();
        }
        return { status: 'passed', actualValue: shouldCheck ? 'Checked' : 'Unchecked', durationMs: Math.round(performance.now() - t0) };
      }

      if (step.action === 'pressKey') {
        var keyName = step.value || 'Enter';
        if (typeof el.focus === 'function') el.focus();
        el.dispatchEvent(new KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true }));
        el.dispatchEvent(new KeyboardEvent('keyup', { key: keyName, bubbles: true, cancelable: true }));
        if (keyName === 'Enter' && el.form) {
          if (typeof el.form.requestSubmit === 'function') el.form.requestSubmit();
          else el.form.submit();
        }
        await new Promise(function(r) { setTimeout(r, 120); });
        return {
          status: 'passed',
          actualValue: 'Pressed ' + keyName,
          durationMs: Math.round(performance.now() - t0),
          navigated: isNavigating
        };
      }

      if (step.action === 'assertVisible') {
        return { status: 'passed', actualValue: 'Visible', durationMs: Math.round(performance.now() - t0) };
      }

      if (step.action === 'assertText') {
        var actualText = (el.innerText || el.textContent || '').trim().replace(/\\s+/g, ' ');
        var expectedText = (step.expectedResult || step.value || '').trim();
        if (!actualText.includes(expectedText)) {
          flashElement(el, '#DC2626');
          throw new Error('Expected text containing "' + expectedText + '", got "' + actualText + '"');
        }
        return { status: 'passed', actualValue: actualText, durationMs: Math.round(performance.now() - t0) };
      }

      if (step.action === 'assertValue') {
        var actualVal = String(el.value != null ? el.value : '');
        var expectedVal = String(step.expectedResult || step.value || '');
        if (actualVal !== expectedVal) {
          flashElement(el, '#DC2626');
          throw new Error('Expected value "' + expectedVal + '", got "' + actualVal + '"');
        }
        return { status: 'passed', actualValue: actualVal, durationMs: Math.round(performance.now() - t0) };
      }

      return { status: 'passed', actualValue: 'Completed', durationMs: Math.round(performance.now() - t0) };
    } catch (err) {
      return {
        status: 'failed',
        actualValue: '',
        errorMessage: err && err.message ? err.message : String(err),
        durationMs: Math.round(performance.now() - t0)
      };
    }
  }

  document.addEventListener('mousemove', function(e) {
    if (mode !== 'assert') {
      if (spyBox) spyBox.style.display = 'none';
      if (spyLabel) spyLabel.style.display = 'none';
      return;
    }
    if (isStepforgeUi(e.target)) return;
    ensureOverlays();
    var rect = e.target.getBoundingClientRect();
    var built = buildLocators(e.target);
    var sel = built.locators[built.activeStrategy] || '';
    spyBox.style.top = rect.top + 'px';
    spyBox.style.left = rect.left + 'px';
    spyBox.style.width = rect.width + 'px';
    spyBox.style.height = rect.height + 'px';
    spyBox.style.display = 'block';

    spyLabel.textContent = e.target.tagName.toLowerCase() + ' · ' + built.activeStrategy + ': ' + sel;
    spyLabel.style.top = Math.max(4, rect.top - 24) + 'px';
    spyLabel.style.left = Math.min(window.innerWidth - 350, Math.max(4, rect.left)) + 'px';
    spyLabel.style.display = 'block';
  }, true);

  document.addEventListener('click', function(e) {
    if (isStepforgeUi(e.target)) return;

    if (mode === 'assert') {
      e.preventDefault();
      e.stopPropagation();
      var target = e.target;
      var built = buildLocators(target);
      var tag = target.tagName.toLowerCase();
      var action = 'assertVisible';
      var expected = 'Element is visible';
      if ((tag === 'input' || tag === 'textarea' || tag === 'select') && target.type !== 'submit' && target.type !== 'button') {
        action = 'assertValue';
        expected = target.value || '';
      } else {
        var txt = (target.innerText || target.textContent || '').trim().replace(/\\s+/g, ' ');
        if (txt) {
          action = 'assertText';
          expected = txt.slice(0, 120);
        }
      }
      emitRecorded({
        type: 'ASSERT_CAPTURED',
        action: action,
        targetLabel: getTargetLabel(target),
        activeStrategy: built.activeStrategy,
        locators: built.locators,
        value: expected,
        expectedResult: expected,
        url: getLogicalUrl()
      });
      var restoreMode = modeBeforeAssert === 'record' ? 'record' : 'idle';
      modeBeforeAssert = 'idle';
      setBridgeMode(restoreMode, true);
      return;
    }

    if (mode === 'record') {
      var el = findInteractiveTarget(e.target);
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
        return;
      }
      if (el.tagName === 'SELECT') return;
      if ((el.tagName === 'INPUT' && ['text','email','password','search','number','tel','url'].indexOf(el.type || 'text') !== -1) || el.tagName === 'TEXTAREA') {
        return;
      }
      flushPendingInput();
      var builtClick = buildLocators(el);
      emitRecorded({
        type: 'RECORDED_ACTION',
        action: 'click',
        targetLabel: getTargetLabel(el),
        activeStrategy: builtClick.activeStrategy,
        locators: builtClick.locators,
        value: '',
        expectedResult: 'Element "' + getTargetLabel(el) + '" responds to click',
        url: getLogicalUrl()
      });
    }
  }, true);

  // Route classic multi-page <a href> links cleanly through /api/proxy while keeping SPA routers intact
  document.addEventListener('click', function(e) {
    if (e.defaultPrevented || mode === 'assert' || isStepforgeUi(e.target)) return;
    var link = e.target.closest ? e.target.closest('a[href]') : null;
    if (link && link.getAttribute('href')) {
      var rawHref = link.getAttribute('href').trim();
      if (rawHref && rawHref.indexOf('#') !== 0 && rawHref.indexOf('javascript:') !== 0 && rawHref.indexOf('mailto:') !== 0 && rawHref.indexOf('tel:') !== 0 && rawHref.indexOf('/api/proxy') !== 0) {
        try {
          var resolved = new URL(rawHref, getLogicalUrl()).toString();
          e.preventDefault();
          flushPendingInput();
          isNavigating = true;
          if (mode === 'replay') postToStudio({ type: 'PAGE_NAVIGATING' });
          window.location.href = '/api/proxy?url=' + encodeURIComponent(resolved) + '&sf_target=' + CONFIG.targetKind;
        } catch (err) {}
      }
    }
  }, false);

  // Route classic GET/POST form submissions cleanly through /api/proxy
  document.addEventListener('submit', function(e) {
    if (e.defaultPrevented || mode === 'assert') return;
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'get').toLowerCase();
    var rawAction = form.getAttribute('action') || getLogicalUrl();
    if (rawAction.indexOf('/api/proxy') === 0) return;
    try {
      var resolved = new URL(rawAction, getLogicalUrl());
      if (method === 'get') {
        e.preventDefault();
        var fd = new FormData(form);
        fd.forEach(function(val, key) {
          resolved.searchParams.set(key, String(val));
        });
        flushPendingInput();
        isNavigating = true;
        if (mode === 'replay') postToStudio({ type: 'PAGE_NAVIGATING' });
        window.location.href = '/api/proxy?url=' + encodeURIComponent(resolved.toString()) + '&sf_target=' + CONFIG.targetKind;
      } else {
        flushPendingInput();
        isNavigating = true;
        if (mode === 'replay') postToStudio({ type: 'PAGE_NAVIGATING' });
        form.setAttribute('action', '/api/proxy?url=' + encodeURIComponent(resolved.toString()) + '&sf_target=' + CONFIG.targetKind);
      }
    } catch (err) {}
  }, false);

  window.addEventListener('beforeunload', function() {
    isNavigating = true;
    if (mode === 'replay') {
      postToStudio({ type: 'PAGE_NAVIGATING' });
    }
  });

  document.addEventListener('input', function(e) {
    if (mode !== 'record' || isStepforgeUi(e.target)) return;
    var el = e.target;
    if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) return;
    if (el.tagName === 'SELECT') return;
    pendingInput = { el: el, value: el.value };
    if (inputTimer) clearTimeout(inputTimer);
    inputTimer = setTimeout(flushPendingInput, 700);
  }, true);

  document.addEventListener('change', function(e) {
    if (mode !== 'record' || isStepforgeUi(e.target)) return;
    var el = e.target;
    if (el.tagName === 'SELECT') {
      flushPendingInput();
      var builtSel = buildLocators(el);
      var optText = el.options && el.selectedIndex >= 0 ? el.options[el.selectedIndex].text.trim() : el.value;
      emitRecorded({
        type: 'RECORDED_ACTION',
        action: 'select',
        targetLabel: getTargetLabel(el),
        activeStrategy: builtSel.activeStrategy,
        locators: builtSel.locators,
        value: el.value,
        expectedResult: 'Option "' + optText + '" selected',
        url: getLogicalUrl()
      });
    } else if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
      flushPendingInput();
      var builtChk = buildLocators(el);
      emitRecorded({
        type: 'RECORDED_ACTION',
        action: 'check',
        targetLabel: getTargetLabel(el),
        activeStrategy: builtChk.activeStrategy,
        locators: builtChk.locators,
        value: String(el.checked),
        expectedResult: el.checked ? 'Checkbox checked' : 'Checkbox unchecked',
        url: getLogicalUrl()
      });
    } else {
      flushPendingInput();
    }
  }, true);

  document.addEventListener('keydown', function(e) {
    if (mode !== 'record' || isStepforgeUi(e.target)) return;
    if (e.key === 'Enter' && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      flushPendingInput();
      var builtKey = buildLocators(e.target);
      emitRecorded({
        type: 'RECORDED_ACTION',
        action: 'pressKey',
        targetLabel: getTargetLabel(e.target),
        activeStrategy: builtKey.activeStrategy,
        locators: builtKey.locators,
        value: 'Enter',
        expectedResult: 'Enter key submitted',
        url: getLogicalUrl()
      });
    }
  }, true);

  function handleStudioCommand(msg) {
    if (!msg || msg.channel !== CHANNEL) return;
    if (msg.targetKind && msg.targetKind !== CONFIG.targetKind) return;

    if (msg.type === 'SET_MODE') {
      setBridgeMode(msg.mode || 'idle', false);
    } else if (msg.type === 'SET_COUNT') {
      capturedCount = Number(msg.count) || 0;
      saveWindowState(undefined, capturedCount);
      updateFloatingBarUI();
    } else if (msg.type === 'RUNNER_STATUS' && typeof msg.text === 'string') {
      runnerStatusText = msg.text;
      updateFloatingBarUI();
    } else if (msg.type === 'NAVIGATE' && msg.url) {
      window.location.href = '/api/proxy?url=' + encodeURIComponent(msg.url) + '&sf_target=' + CONFIG.targetKind;
    } else if (msg.type === 'HIGHLIGHT_LOCATOR') {
      var target = resolveElement(msg.strategy, msg.locator);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        flashElement(target, '#2563EB');
      }
    } else if (msg.type === 'EXECUTE_STEP') {
      if (CONFIG.targetKind === 'runner' && msg.step) {
        runnerStatusText = 'Step ' + (msg.step.order || '') + ': ' + (msg.step.action || '') + ' (' + (msg.step.targetLabel || '') + ')';
        updateFloatingBarUI();
      }
      executeStep(msg.step).then(function(result) {
        postToStudio(Object.assign({ type: 'STEP_RESULT', requestId: msg.requestId }, result));
      });
    } else if (msg.type === 'PING') {
      postToStudio({ type: 'BRIDGE_READY', url: getLogicalUrl(), title: document.title, mode: mode });
    }
  }

  window.addEventListener('message', function(e) {
    handleStudioCommand(e.data);
  });

  if (bc) {
    bc.onmessage = function(e) {
      handleStudioCommand(e.data);
    };
  }

  function notifyReady() {
    renderFloatingBar();
    postToStudio({ type: 'BRIDGE_READY', url: getLogicalUrl(), title: document.title, mode: mode });
  }

  if (CONFIG.targetKind !== 'headless' && window.self === window.top) {
    setInterval(function() {
      if (barHost && !barHost.isConnected && (document.documentElement || document.body)) {
        (document.documentElement || document.body).appendChild(barHost);
      }
    }, 1500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', notifyReady);
  } else {
    notifyReady();
  }
})();
</script>`;
}
