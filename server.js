import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    return express.json()(req, res, next);
  }
  next();
});

const UPSTREAM = {
  token:        { base: 'https://ai-sbx.avlr.sh',                   path: '/connect/token' },
  classify:     { base: 'https://hscode.avatax.sbx.avalara.com',     path: '/hscode/classify' },
  selfclassify: { base: 'https://api.sbx.avalara.com',               path: '/hscodeselfclassify/classification' },
  schedule:     { base: 'https://api.sbx.avalara.com',               path: '/hscodeselfclassify/tradedata/importschedule' },
  quote:        { base: 'https://quoting-sbx.xbo.avalara.com',       path: '/api/v2/companies/quotes/create' },
  // Denied Party Screening (deployed separately as a Python/FastAPI service
  // on its own EB environment). Override DPS_BASE_URL per deploy.
  dps:          { base: process.env.DPS_BASE_URL || 'http://localhost:8000' },
};

// ── OAuth token (credentials injected server-side) ──────────────────
app.post('/api/token', async (req, res) => {
  try {
    const upstream = UPSTREAM.token;
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: process.env.AVALARA_CLIENT_ID,
      client_secret: process.env.AVALARA_CLIENT_SECRET,
      scope: 'avatax_api',
    });

    const resp = await fetch(`${upstream.base}${upstream.path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    const data = await resp.text();
    console.log('[Token proxy] ← status:', resp.status);
    res.status(resp.status).set('Content-Type', resp.headers.get('content-type') || 'application/json').send(data);
  } catch (err) {
    console.error('Token proxy error:', err);
    res.status(502).json({ error: 'Token request failed' });
  }
});

// ── AutoHS classify ─────────────────────────────────────────────────
app.post('/api/classify', async (req, res) => {
  try {
    const upstream = UPSTREAM.classify;
    const resp = await fetch(`${upstream.base}${upstream.path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: req.headers.authorization || '',
        'avalara-version': req.headers['avalara-version'] || '1.0',
      },
      body: JSON.stringify(req.body),
    });

    const data = await resp.text();
    res.status(resp.status).set('Content-Type', resp.headers.get('content-type') || 'application/json').send(data);
  } catch (err) {
    console.error('Classify proxy error:', err);
    res.status(502).json({ error: 'Classification request failed' });
  }
});

// ── SelfServe classify ──────────────────────────────────────────────
app.post('/api/selfclassify', async (req, res) => {
  try {
    const upstream = UPSTREAM.selfclassify;
    const authHeader = req.headers.authorization || '';
    console.log('[SelfClassify proxy] → state:', req.body?.state, 'auth:', authHeader.substring(0, 20) + '...');

    const resp = await fetch(`${upstream.base}${upstream.path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: authHeader,
        'avalara-version': req.headers['avalara-version'] || '1.0',
      },
      body: JSON.stringify(req.body),
    });

    const data = await resp.text();
    console.log('[SelfClassify proxy] ← status:', resp.status, 'length:', data.length);
    res.status(resp.status).set('Content-Type', resp.headers.get('content-type') || 'application/json').send(data);
  } catch (err) {
    console.error('SelfClassify proxy error:', err);
    res.status(502).json({ error: 'SelfClassify request failed' });
  }
});

// ── Import schedule ─────────────────────────────────────────────────
app.get('/api/schedule/:code/:origin/:dest', async (req, res) => {
  const { code, origin, dest } = req.params;
  const lang = req.query.language || 'EN';
  const upstream = UPSTREAM.schedule;
  const url = `${upstream.base}${upstream.path}/${code}/${origin}/${dest}?language=${lang}`;

  console.log('[Schedule proxy] →', url);

  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: req.headers.authorization || '',
        'avalara-version': req.headers['avalara-version'] || '1.0',
      },
    });

    const data = await resp.text();
    console.log('[Schedule proxy] ← status:', resp.status, 'length:', data.length);
    res.status(resp.status).set('Content-Type', resp.headers.get('content-type') || 'application/json').send(data);
  } catch (err) {
    console.error('[Schedule proxy] error:', err);
    res.status(502).json({ error: 'Schedule request failed' });
  }
});

// ── Quoting (credentials injected server-side) ──────────────────────
app.post('/api/quote', async (req, res) => {
  try {
    const upstream = UPSTREAM.quote;
    const credentials = Buffer.from(
      `${process.env.QUOTE_USER_ID}:${process.env.QUOTE_PASSWORD}`
    ).toString('base64');

    const resp = await fetch(`${upstream.base}${upstream.path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify(req.body),
    });

    const data = await resp.text();
    res.status(resp.status).set('Content-Type', resp.headers.get('content-type') || 'application/json').send(data);
  } catch (err) {
    console.error('Quote proxy error:', err);
    res.status(502).json({ error: 'Quoting request failed' });
  }
});

// ── Address Validation (Avalara AvaTax) ──────────────────────────────
app.post('/api/address/resolve', async (req, res) => {
  try {
    const credentials = Buffer.from(
      `${process.env.AVATAX_USER_ID}:${process.env.AVATAX_PASSWORD}`
    ).toString('base64');

    const resp = await fetch('https://rest.avatax.com/api/v2/addresses/resolve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify(req.body),
    });

    const data = await resp.text();
    res.status(resp.status).set('Content-Type', resp.headers.get('content-type') || 'application/json').send(data);
  } catch (err) {
    console.error('Address validation proxy error:', err);
    res.status(502).json({ error: 'Address validation request failed' });
  }
});

// ── Denied Party Screening (DPS) ────────────────────────────────────
// Thin passthrough to the standalone FastAPI DPS service. The API key,
// if configured, is injected here so the browser never sees it.
async function dpsProxy(req, res, { method, upstreamPath, forwardBody }) {
  const base = UPSTREAM.dps.base;
  if (!base) {
    return res.status(503).json({ error: 'DPS_BASE_URL is not configured' });
  }
  const url = `${base}${upstreamPath}`;
  const headers = { Accept: 'application/json' };
  if (forwardBody) headers['Content-Type'] = 'application/json';
  if (process.env.DPS_API_KEY) headers['X-API-Key'] = process.env.DPS_API_KEY;

  try {
    const resp = await fetch(url, {
      method,
      headers,
      body: forwardBody ? JSON.stringify(req.body) : undefined,
    });
    const data = await resp.text();
    console.log(`[DPS proxy] ${method} ${upstreamPath} ← status:`, resp.status);
    res.status(resp.status)
      .set('Content-Type', resp.headers.get('content-type') || 'application/json')
      .send(data);
  } catch (err) {
    console.error(`[DPS proxy] ${method} ${upstreamPath} error:`, err);
    res.status(502).json({ error: 'DPS request failed' });
  }
}

app.post('/api/dps/check-party', (req, res) =>
  dpsProxy(req, res, { method: 'POST', upstreamPath: '/v1/check-party', forwardBody: true })
);
app.post('/api/dps/check-batch', (req, res) =>
  dpsProxy(req, res, { method: 'POST', upstreamPath: '/v1/check-batch', forwardBody: true })
);
app.get('/api/dps/lists', (req, res) =>
  dpsProxy(req, res, { method: 'GET', upstreamPath: '/v1/lists', forwardBody: false })
);
app.get('/api/dps/health', (req, res) =>
  dpsProxy(req, res, { method: 'GET', upstreamPath: '/health', forwardBody: false })
);

// ── Serve static frontend build ─────────────────────────────────────
app.use(express.static(join(__dirname, 'dist')));
app.get('/{*splat}', (_req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});
