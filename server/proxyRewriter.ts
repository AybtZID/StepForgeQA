import { getRecorderBridgeScript } from './recorderBridge.ts';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSkippableUrl(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  return (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('about:') ||
    trimmed.startsWith('/api/proxy')
  );
}

export function toProxyUrl(rawUrl: string, baseUrl: string): string {
  if (isSkippableUrl(rawUrl)) return rawUrl;
  try {
    const resolved = new URL(rawUrl.trim(), baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return rawUrl;
    }
    return `/api/proxy?url=${encodeURIComponent(resolved.toString())}`;
  } catch {
    return rawUrl;
  }
}

export function rewriteCssUrls(css: string, cssBaseUrl: string): string {
  let rewritten = css.replace(
    /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi,
    (_full, quote: string, rawPath: string) => {
      if (isSkippableUrl(rawPath)) return _full;
      const proxied = toProxyUrl(rawPath, cssBaseUrl);
      const q = quote || '"';
      return `url(${q}${proxied}${q})`;
    }
  );

  rewritten = rewritten.replace(
    /@import\s+(["'])([^"']+)\1/gi,
    (_full, quote: string, rawPath: string) => {
      if (isSkippableUrl(rawPath)) return _full;
      const proxied = toProxyUrl(rawPath, cssBaseUrl);
      return `@import ${quote}${proxied}${quote}`;
    }
  );

  return rewritten;
}

export function rewriteJsImports(js: string, jsBaseUrl: string): string {
  // Rewrite static ES imports/exports whose specifier starts with ./, ../, or /
  let out = js.replace(
    /(\b(?:import|export)\b[^;"'\n]*?\bfrom\s*)(["'])((?:\.\.?\/|\/)[^"'\s]+)\2/g,
    (_full, prefix: string, quote: string, spec: string) => {
      return `${prefix}${quote}${toProxyUrl(spec, jsBaseUrl)}${quote}`;
    }
  );

  // Rewrite side-effect static imports: import "./chunk.js"
  out = out.replace(
    /(\bimport\s*)(["'])((?:\.\.?\/|\/)[^"'\s]+)\2/g,
    (_full, prefix: string, quote: string, spec: string) => {
      return `${prefix}${quote}${toProxyUrl(spec, jsBaseUrl)}${quote}`;
    }
  );

  // Rewrite dynamic import("./chunk.js") or import("/assets/chunk.js")
  out = out.replace(
    /(\bimport\s*\(\s*)(["'])((?:\.\.?\/|\/)[^"'\s]+)\2(\s*\))/g,
    (_full, prefix: string, quote: string, spec: string, suffix: string) => {
      return `${prefix}${quote}${toProxyUrl(spec, jsBaseUrl)}${quote}${suffix}`;
    }
  );

  return out;
}

function buildEarlyProxyShim(targetUrl: string, targetKind: 'record' | 'runner' | 'headless'): string {
  let targetOrigin = '';
  let targetPath = '/';
  try {
    const parsed = new URL(targetUrl);
    targetOrigin = parsed.origin;
    targetPath = parsed.pathname + parsed.search + parsed.hash;
  } catch {
    targetOrigin = targetUrl;
  }

  const configJson = JSON.stringify({
    targetUrl,
    targetOrigin,
    targetPath,
    targetKind,
  });

  return `<script data-stepforge-shim="true">
(function() {
  if (window.__stepforgeShimLoaded) return;
  window.__stepforgeShimLoaded = true;

  var CFG = ${configJson};
  window.__stepforgeProxyOrigin = CFG.targetOrigin;
  window.__stepforgeCurrentUrl = CFG.targetUrl;

  var origPush = window.history.pushState.bind(window.history);
  var origReplace = window.history.replaceState.bind(window.history);

  function shouldBypassPath(path) {
    return path.indexOf('/api/proxy') === 0;
  }

  function toProxyEndpoint(rawUrl) {
    if (rawUrl == null) return rawUrl;
    var s = String(rawUrl).trim();
    if (!s || s.indexOf('/api/proxy') === 0 || s.indexOf('data:') === 0 || s.indexOf('blob:') === 0 || s.indexOf('javascript:') === 0 || s.indexOf('about:') === 0 || s.charAt(0) === '#') {
      return rawUrl;
    }
    try {
      // Relative or root-relative URLs belong to the proxied target site
      if (s.charAt(0) === '/' || s.indexOf('://') === -1) {
        var resolvedRel = new URL(s, window.__stepforgeCurrentUrl || CFG.targetUrl);
        return '/api/proxy?url=' + encodeURIComponent(resolvedRel.toString());
      }
      var parsed = new URL(s);
      // Rewrite target-origin requests and external HTTP(S) subresource requests through proxy
      if (parsed.origin === CFG.targetOrigin) {
        return '/api/proxy?url=' + encodeURIComponent(parsed.toString());
      }
      if (parsed.origin === window.location.origin) {
        // An un-rewritten URL resolved against our iframe origin; redirect it to target origin
        var rebased = new URL(parsed.pathname + parsed.search + parsed.hash, CFG.targetOrigin);
        return '/api/proxy?url=' + encodeURIComponent(rebased.toString());
      }
    } catch (e) {}
    return rawUrl;
  }

  // Align window.location.pathname with the target site's path so SPAs (React/Vue/Next) route properly
  try {
    if (CFG.targetPath && !shouldBypassPath(CFG.targetPath)) {
      origReplace(null, '', CFG.targetPath);
    }
  } catch (e) {}

  function updateVirtualUrl(nextUrl) {
    try {
      var resolved = new URL(String(nextUrl), window.__stepforgeCurrentUrl || CFG.targetUrl);
      if (resolved.origin === window.location.origin) {
        resolved = new URL(resolved.pathname + resolved.search + resolved.hash, CFG.targetOrigin);
      }
      window.__stepforgeCurrentUrl = resolved.toString();
      var urlMsg = { channel: 'stepforge-qa', targetKind: CFG.targetKind || 'record', type: 'URL_CHANGED', url: window.__stepforgeCurrentUrl };
      if (window.parent && window.parent !== window) window.parent.postMessage(urlMsg, '*');
      if (window.opener && !window.opener.closed) window.opener.postMessage(urlMsg, '*');
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          var ch = new BroadcastChannel('stepforge-qa');
          ch.postMessage(urlMsg);
          ch.close();
        } catch (err) {}
      }
    } catch (e) {}
  }

  window.history.pushState = function(state, title, url) {
    var safeUrl = url;
    if (url != null) {
      try {
        var u = new URL(String(url), window.__stepforgeCurrentUrl || CFG.targetUrl);
        safeUrl = u.pathname + u.search + u.hash;
        if (shouldBypassPath(safeUrl)) safeUrl = '/';
      } catch (e) {}
    }
    var ret = origPush(state, title, safeUrl);
    if (url != null) updateVirtualUrl(safeUrl);
    return ret;
  };

  window.history.replaceState = function(state, title, url) {
    var safeUrl = url;
    if (url != null) {
      try {
        var u = new URL(String(url), window.__stepforgeCurrentUrl || CFG.targetUrl);
        safeUrl = u.pathname + u.search + u.hash;
        if (shouldBypassPath(safeUrl)) safeUrl = '/';
      } catch (e) {}
    }
    var ret = origReplace(state, title, safeUrl);
    if (url != null) updateVirtualUrl(safeUrl);
    return ret;
  };

  window.addEventListener('popstate', function() {
    updateVirtualUrl(window.location.pathname + window.location.search + window.location.hash);
  });

  // Patch fetch()
  if (window.fetch) {
    var origFetch = window.fetch.bind(window);
    window.fetch = function(input, init) {
      try {
        if (typeof input === 'string') {
          input = toProxyEndpoint(input);
        } else if (input && typeof input.url === 'string') {
          var next = toProxyEndpoint(input.url);
          if (next !== input.url) {
            input = new Request(next, input);
          }
        }
      } catch (e) {}
      return origFetch(input, init);
    };
  }

  // Patch XMLHttpRequest
  if (window.XMLHttpRequest && window.XMLHttpRequest.prototype.open) {
    var origXhrOpen = window.XMLHttpRequest.prototype.open;
    window.XMLHttpRequest.prototype.open = function(method, url) {
      var args = Array.prototype.slice.call(arguments);
      args[1] = toProxyEndpoint(url);
      return origXhrOpen.apply(this, args);
    };
  }

  // Patch dynamic DOM src/href property setters & setAttribute so React/SPA images and scripts load via proxy
  function wrapAttrProp(proto, propName) {
    if (!proto) return;
    var desc = Object.getOwnPropertyDescriptor(proto, propName);
    if (!desc || !desc.set) return;
    Object.defineProperty(proto, propName, {
      configurable: true,
      enumerable: desc.enumerable,
      get: desc.get,
      set: function(val) {
        return desc.set.call(this, toProxyEndpoint(val));
      }
    });
  }

  wrapAttrProp(window.HTMLImageElement && window.HTMLImageElement.prototype, 'src');
  wrapAttrProp(window.HTMLScriptElement && window.HTMLScriptElement.prototype, 'src');
  wrapAttrProp(window.HTMLLinkElement && window.HTMLLinkElement.prototype, 'href');
  wrapAttrProp(window.HTMLSourceElement && window.HTMLSourceElement.prototype, 'src');
  wrapAttrProp(window.HTMLMediaElement && window.HTMLMediaElement.prototype, 'src');

  var origSetAttr = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function(name, value) {
    var lower = String(name).toLowerCase();
    var tag = this.tagName;
    if ((lower === 'src' && (tag === 'IMG' || tag === 'SCRIPT' || tag === 'SOURCE' || tag === 'VIDEO' || tag === 'AUDIO' || tag === 'IFRAME')) ||
        (lower === 'href' && tag === 'LINK')) {
      value = toProxyEndpoint(value);
    }
    return origSetAttr.call(this, name, value);
  };

  if (typeof window.open === 'function') {
    var origWindowOpen = window.open.bind(window);
    window.open = function(url, target, features) {
      if (url != null && String(url).trim() !== '') {
        var proxied = toProxyEndpoint(url);
        if (typeof proxied === 'string' && proxied.indexOf('/api/proxy') === 0 && proxied.indexOf('sf_target=') === -1) {
          proxied += (proxied.indexOf('?') === -1 ? '?' : '&') + 'sf_target=' + encodeURIComponent(CFG.targetKind || 'window');
        }
        return origWindowOpen(proxied, target, features);
      }
      return origWindowOpen(url, target, features);
    };
  }
})();
</script>`;
}

export function rewriteProxiedHtml(
  html: string,
  targetUrl: string,
  targetKind: 'record' | 'runner' | 'headless' = 'record'
): string {
  // Remove restrictive CSP meta tags and target <base> tags
  let out = html
    .replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '')
    .replace(/<base\b[^>]*>/gi, '');

  // Strip integrity & crossorigin attributes on script/link so proxied resources execute freely
  out = out.replace(/(<(?:script|link)\b[^>]*?)\s+integrity=(["'])[^"']*\2/gi, '$1');
  out = out.replace(/(<(?:script|link)\b[^>]*?)\s+crossorigin(?:=(["'])[^"']*\2)?/gi, '$1');

  // Rewrite src="..." on script, img, source, video, audio, iframe, embed
  out = out.replace(
    /(<(?:script|img|source|video|audio|iframe|embed)\b[^>]*?\bsrc=)(["'])([^"']+)\2/gi,
    (_full, prefix: string, quote: string, val: string) => {
      return `${prefix}${quote}${toProxyUrl(val, targetUrl)}${quote}`;
    }
  );

  // Rewrite href="..." on <link> tags (CSS, icons, preloads)
  out = out.replace(
    /(<link\b[^>]*?\bhref=)(["'])([^"']+)\2/gi,
    (_full, prefix: string, quote: string, val: string) => {
      return `${prefix}${quote}${toProxyUrl(val, targetUrl)}${quote}`;
    }
  );

  // Rewrite srcset="..."
  out = out.replace(
    /\bsrcset=(["'])([^"']+)\1/gi,
    (_full, quote: string, val: string) => {
      const rewritten = val
        .split(',')
        .map((entry) => {
          const parts = entry.trim().split(/\s+/);
          if (!parts[0]) return entry;
          parts[0] = toProxyUrl(parts[0], targetUrl);
          return parts.join(' ');
        })
        .join(', ');
      return `srcset=${quote}${rewritten}${quote}`;
    }
  );

  // Rewrite inline <style>...</style> url(...)
  out = out.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
    (_full, open: string, cssBody: string, close: string) => {
      return `${open}${rewriteCssUrls(cssBody, targetUrl)}${close}`;
    }
  );

  const shim = buildEarlyProxyShim(targetUrl, targetKind);
  const bridge = getRecorderBridgeScript({ initialTargetUrl: targetUrl, targetKind });

  if (/<head[^>]*>/i.test(out)) {
    out = out.replace(/<head[^>]*>/i, (match) => `${match}\n${shim}`);
  } else {
    out = `${shim}\n${out}`;
  }

  if (/<\/body>/i.test(out)) {
    out = out.replace(/<\/body>/i, `\n${bridge}\n</body>`);
  } else {
    out = `${out}\n${bridge}`;
  }

  return out;
}

export function renderProxyErrorHtml(message: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="UTF-8" /><title>Proxy Error</title>
<style>body{font-family:system-ui,sans-serif;background:#F8FAFC;color:#0F172A;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;}
.box{max-width:480px;background:#FFF;border:1px solid #E2E8F0;border-radius:8px;padding:24px;}
h1{font-size:17px;margin:0 0 8px 0;color:#B91C1C;}p{font-size:13px;color:#475569;margin:0;line-height:1.5;}</style>
</head>
<body>
  <div class="box">
    <h1>Could not load target website</h1>
    <p>${escapeHtml(message)}</p>
  </div>
</body>
</html>`;
}
