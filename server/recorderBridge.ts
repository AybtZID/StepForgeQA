export function getRecorderBridgeScript(options: {
  initialTargetUrl: string;
  isProxy: boolean;
}): string {
  const configJson = JSON.stringify({
    initialTargetUrl: options.initialTargetUrl,
    isProxy: options.isProxy,
  });

  return `<script data-stepforge-bridge="true">
(function() {
  if (window.__stepforgeBridgeLoaded) return;
  window.__stepforgeBridgeLoaded = true;

  var CONFIG = ${configJson};
  var CHANNEL = 'stepforge-qa';
  var mode = 'idle'; // 'idle' | 'record' | 'assert' | 'replay'
  var pendingInput = null;
  var inputTimer = null;

  var spyBox = null;
  var spyLabel = null;
  var highlightBox = null;

  function ensureOverlays() {
    if (!document.body) return;
    if (!spyBox) {
      spyBox = document.createElement('div');
      spyBox.setAttribute('data-stepforge-ui', 'true');
      spyBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #2563EB;background:rgba(37,99,235,0.08);border-radius:4px;display:none;transition:all 80ms ease-out;';
      spyLabel = document.createElement('div');
      spyLabel.setAttribute('data-stepforge-ui', 'true');
      spyLabel.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;background:#0F172A;color:#F8FAFC;font:500 11px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;padding:3px 7px;border-radius:4px;display:none;max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 12px rgba(15,23,42,0.25);';
      document.body.appendChild(spyBox);
      document.body.appendChild(spyLabel);
    }
    if (!highlightBox) {
      highlightBox = document.createElement('div');
      highlightBox.setAttribute('data-stepforge-ui', 'true');
      highlightBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #16A34A;background:rgba(22,163,74,0.12);border-radius:4px;display:none;';
      document.body.appendChild(highlightBox);
    }
  }

  function isStepforgeUi(el) {
    return !!(el && el.closest && el.closest('[data-stepforge-ui="true"]'));
  }

  function getLogicalUrl() {
    if (CONFIG.isProxy) {
      if (window.__stepforgeCurrentUrl) return window.__stepforgeCurrentUrl;
      try {
        var u = new URL(window.location.href);
        var target = u.searchParams.get('url');
        if (target) return target;
        return new URL(window.location.pathname + window.location.search + window.location.hash, CONFIG.initialTargetUrl).toString();
      } catch (e) {}
      return CONFIG.initialTargetUrl;
    }
    return window.location.pathname + window.location.search + window.location.hash;
  }

  function postToStudio(payload) {
    try {
      window.parent.postMessage(Object.assign({ channel: CHANNEL }, payload), '*');
    } catch (e) {}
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

  function flushPendingInput() {
    if (!pendingInput) return;
    var data = pendingInput;
    pendingInput = null;
    if (inputTimer) {
      clearTimeout(inputTimer);
      inputTimer = null;
    }
    var built = buildLocators(data.el);
    postToStudio({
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

  function isVisible(el) {
    if (!el) return false;
    var style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function waitFor(strategy, locator, timeoutMs) {
    var deadline = Date.now() + (timeoutMs || 5000);
    return new Promise(function(resolve, reject) {
      function check() {
        var el = resolveElement(strategy, locator);
        if (el && isVisible(el)) return resolve(el);
        if (Date.now() >= deadline) {
          return reject(new Error('Element not found or not visible (' + strategy + ': ' + locator + ')'));
        }
        setTimeout(check, 100);
      }
      check();
    });
  }

  function flashElement(el, color) {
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
        var waited = await waitFor(strategy, locator, timeout);
        flashElement(waited, '#16A34A');
        return { status: 'passed', actualValue: 'Element visible', durationMs: Math.round(performance.now() - t0) };
      }

      var el = await waitFor(strategy, locator, timeout);
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
      flashElement(el, '#16A34A');

      if (step.action === 'click') {
        if (typeof el.focus === 'function') el.focus();
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
        el.click();
        return { status: 'passed', actualValue: 'Clicked ' + (step.targetLabel || locator), durationMs: Math.round(performance.now() - t0) };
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
        return { status: 'passed', actualValue: 'Pressed ' + keyName, durationMs: Math.round(performance.now() - t0) };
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

  // Event listeners for Record & Assert Spy modes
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
      postToStudio({
        type: 'ASSERT_CAPTURED',
        action: action,
        targetLabel: getTargetLabel(target),
        activeStrategy: built.activeStrategy,
        locators: built.locators,
        value: expected,
        expectedResult: expected,
        url: getLogicalUrl()
      });
      return;
    }

    if (mode === 'record') {
      var el = findInteractiveTarget(e.target);
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
        return; // handled cleanly in change listener
      }
      if (el.tagName === 'SELECT') return; // handled in change listener
      if ((el.tagName === 'INPUT' && ['text','email','password','search','number','tel','url'].indexOf(el.type || 'text') !== -1) || el.tagName === 'TEXTAREA') {
        return; // focusing an input shouldn't emit click; typing emits type
      }
      flushPendingInput();
      var builtClick = buildLocators(el);
      postToStudio({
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

  // Bubble-phase fallback for traditional <a href> links when running inside /api/proxy
  if (CONFIG.isProxy) {
    document.addEventListener('click', function(e) {
      if (e.defaultPrevented || mode === 'assert') return;
      var link = e.target.closest ? e.target.closest('a[href]') : null;
      if (link && link.getAttribute('href')) {
        var rawHref = link.getAttribute('href').trim();
        if (rawHref && rawHref.indexOf('#') !== 0 && rawHref.indexOf('javascript:') !== 0 && rawHref.indexOf('mailto:') !== 0 && rawHref.indexOf('tel:') !== 0 && rawHref.indexOf('/api/proxy') !== 0) {
          try {
            var resolved = new URL(rawHref, getLogicalUrl()).toString();
            e.preventDefault();
            window.location.href = '/api/proxy?url=' + encodeURIComponent(resolved);
          } catch (err) {}
        }
      }
    }, false);
  }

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
      postToStudio({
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
      postToStudio({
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
      postToStudio({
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

  window.addEventListener('message', function(e) {
    var msg = e.data;
    if (!msg || msg.channel !== CHANNEL) return;
    if (msg.type === 'SET_MODE') {
      flushPendingInput();
      mode = msg.mode || 'idle';
      if (mode !== 'assert' && spyBox && spyLabel) {
        spyBox.style.display = 'none';
        spyLabel.style.display = 'none';
      }
      postToStudio({ type: 'MODE_ACK', mode: mode });
    } else if (msg.type === 'HIGHLIGHT_LOCATOR') {
      var target = resolveElement(msg.strategy, msg.locator);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        flashElement(target, '#2563EB');
      }
    } else if (msg.type === 'EXECUTE_STEP') {
      executeStep(msg.step).then(function(result) {
        postToStudio(Object.assign({ type: 'STEP_RESULT', requestId: msg.requestId }, result));
      });
    } else if (msg.type === 'PING') {
      postToStudio({ type: 'BRIDGE_READY', url: getLogicalUrl(), title: document.title, isProxy: CONFIG.isProxy });
    }
  });

  function notifyReady() {
    postToStudio({ type: 'BRIDGE_READY', url: getLogicalUrl(), title: document.title, isProxy: CONFIG.isProxy });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', notifyReady);
  } else {
    notifyReady();
  }
})();
</script>`;
}
