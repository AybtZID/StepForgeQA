import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateExternalUrl } from './server/proxyGuard.ts';
import {
  renderProxyErrorHtml,
  rewriteCssUrls,
  rewriteJsImports,
  rewriteProxiedHtml,
} from './server/proxyRewriter.ts';
import { renderDemoSite } from './server/demoSites.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const MAX_PROXY_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_PROXY_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']);

async function fetchWithSafeRedirects(
  initialUrl: URL,
  method: string,
  reqHeaders: express.Request['headers'],
  bodyBuffer?: Buffer,
  maxRedirects = 5
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = initialUrl;
  let currentMethod = method;
  let currentBody = bodyBuffer;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const forwardHeaders: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept:
        typeof reqHeaders.accept === 'string'
          ? reqHeaders.accept
          : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    };
    if (typeof reqHeaders['content-type'] === 'string' && currentBody) {
      forwardHeaders['Content-Type'] = reqHeaders['content-type'];
    }
    if (typeof reqHeaders.authorization === 'string') {
      forwardHeaders.Authorization = reqHeaders.authorization;
    }

    let res: Response;
    try {
      res = await fetch(currentUrl.toString(), {
        method: currentMethod,
        redirect: 'manual',
        signal: controller.signal,
        headers: forwardHeaders,
        body:
          currentBody && currentMethod !== 'GET' && currentMethod !== 'HEAD'
            ? new Uint8Array(currentBody)
            : undefined,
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
      if (res.status === 301 || res.status === 302 || res.status === 303) {
        currentMethod = 'GET';
        currentBody = undefined;
      }
      continue;
    }

    return { response: res, finalUrl: currentUrl.toString() };
  }

  throw new Error('Too many redirects while loading target URL.');
}

async function startServer() {
  const app = express();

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

  // SSRF-hardened reverse proxy for live external website testing (HTML, CSS, JS, images, API calls)
  app.all('/api/proxy', express.raw({ type: '*/*', limit: '2mb' }), async (req, res) => {
    const method = req.method.toUpperCase();
    if (!ALLOWED_PROXY_METHODS.has(method)) {
      res.status(405).send('Method not allowed.');
      return;
    }

    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).send('Missing ?url= parameter.');
      return;
    }

    try {
      const validatedUrl = await validateExternalUrl(rawUrl);
      const bodyBuf = Buffer.isBuffer(req.body) && req.body.length > 0 ? req.body : undefined;
      const { response, finalUrl } = await fetchWithSafeRedirects(
        validatedUrl,
        method,
        req.headers,
        bodyBuf
      );

      const contentType = (response.headers.get('content-type') || 'application/octet-stream').toLowerCase();
      const buf = Buffer.from(await response.arrayBuffer());
      if (buf.byteLength > MAX_PROXY_BYTES) {
        res.status(413).send('Target resource exceeds the 10 MB proxy limit.');
        return;
      }

      if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
        const html = rewriteProxiedHtml(buf.toString('utf-8'), finalUrl);
        res.status(response.status);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(html);
        return;
      }

      if (contentType.includes('text/css')) {
        const css = rewriteCssUrls(buf.toString('utf-8'), finalUrl);
        res.status(response.status);
        res.setHeader('Content-Type', 'text/css; charset=utf-8');
        res.send(css);
        return;
      }

      if (
        contentType.includes('javascript') ||
        contentType.includes('ecmascript') ||
        finalUrl.split('?')[0].endsWith('.js') ||
        finalUrl.split('?')[0].endsWith('.mjs')
      ) {
        const js = rewriteJsImports(buf.toString('utf-8'), finalUrl);
        res.status(response.status);
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(js);
        return;
      }

      res.status(response.status);
      res.setHeader('Content-Type', response.headers.get('content-type') || 'application/octet-stream');
      res.send(buf);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch target URL.';
      res.status(502).setHeader('Content-Type', 'text/html; charset=utf-8').send(renderProxyErrorHtml(message));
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
