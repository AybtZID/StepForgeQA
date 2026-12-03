import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateExternalUrl } from './server/proxyGuard.ts';
import { getRecorderBridgeScript } from './server/recorderBridge.ts';
import { renderDemoSite } from './server/demoSites.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const MAX_PROXY_BYTES = 5 * 1024 * 1024; // 5 MB

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectIntoHtml(html: string, targetUrl: string): string {
  const baseTag = `<base href="${escapeHtml(targetUrl)}" />`;
  const bridge = getRecorderBridgeScript({ initialTargetUrl: targetUrl, isProxy: true });

  // Strip restrictive meta CSP tags if present so the bridge script can run in proxy iframe
  let cleaned = html.replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '');

  if (/<head[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<head[^>]*>/i, (match) => `${match}\n${baseTag}`);
  } else {
    cleaned = `${baseTag}\n${cleaned}`;
  }

  if (/<\/body>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<\/body>/i, `${bridge}\n</body>`);
  } else {
    cleaned = `${cleaned}\n${bridge}`;
  }

  return cleaned;
}

async function fetchWithSafeRedirects(initialUrl: URL, maxRedirects = 5): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    let res: Response;
    try {
      res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; StepForgeQA/1.0)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
    } finally {
      clearTimeout(timeout);
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return { response: res, finalUrl: currentUrl.toString() };
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await validateExternalUrl(nextUrl);
      continue;
    }

    return { response: res, finalUrl: currentUrl.toString() };
  }

  throw new Error('Too many redirects while loading target URL.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Built-in interactive demo applications
  app.get('/demo/:slug', (req, res) => {
    const html = renderDemoSite(req.params.slug);
    if (!html) {
      res.status(404).send('Demo site not found.');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // SSRF-hardened reverse proxy for live external website testing
  app.get('/api/proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).send('Missing ?url= parameter.');
      return;
    }

    try {
      const validatedUrl = await validateExternalUrl(rawUrl);
      const { response, finalUrl } = await fetchWithSafeRedirects(validatedUrl);
      const contentType = response.headers.get('content-type') || 'text/html; charset=utf-8';

      const buf = Buffer.from(await response.arrayBuffer());
      if (buf.byteLength > MAX_PROXY_BYTES) {
        res.status(413).send('Target page exceeds the 5 MB proxy limit.');
        return;
      }

      if (contentType.toLowerCase().includes('text/html') || contentType.toLowerCase().includes('application/xhtml+xml')) {
        const html = injectIntoHtml(buf.toString('utf-8'), finalUrl);
        res.status(response.status);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
        return;
      }

      res.status(response.status);
      res.setHeader('Content-Type', contentType);
      res.send(buf);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch target URL.';
      res.status(502).setHeader('Content-Type', 'text/html; charset=utf-8').send(`<!doctype html>
<html lang="en">
<head><meta charset="UTF-8" /><title>Proxy Error</title>
<style>body{font-family:system-ui,sans-serif;background:#F8FAFC;color:#0F172A;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;}
.box{max-width:460px;background:#FFF;border:1px solid #E2E8F0;border-radius:8px;padding:24px;}
h1{font-size:17px;margin:0 0 8px 0;color:#B91C1C;}p{font-size:13px;color:#475569;margin:0;line-height:1.5;}</style>
</head>
<body>
  <div class="box">
    <h1>Could not load target website</h1>
    <p>${escapeHtml(message)}</p>
  </div>
</body>
</html>`);
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StepForge QA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
