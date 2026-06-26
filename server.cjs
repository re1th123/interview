/**
 * server.cjs — Microsandbox Execution Proxy
 *
 * HOW TO USE:
 *   1. Install Microsandbox:  pip install microsandbox
 *   2. Start the daemon:      microsandbox daemon start
 *   3. In a second terminal:  node server.cjs
 *   4. Run Vite as usual:     npm run dev
 *
 * The Vite dev server runs on port 5173.
 * This proxy runs on port 3001 and bridges browser → Microsandbox daemon (port 5555).
 *
 * If Microsandbox is not running, the proxy responds with 503 and the UI
 * falls back to showing "Code execution is currently unavailable."
 */

const express = require('express');
const cors = require('cors');
const http = require('http');

const app = express();
const PORT = 3001;
const MICROSANDBOX_HOST = 'localhost';
const MICROSANDBOX_PORT = 5555;
const EXECUTION_TIMEOUT_MS = 30_000;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

/** Map frontend language IDs to Microsandbox sandbox types */
const LANGUAGE_MAP = {
  python: 'python3',
  javascript: 'node',
  java: 'java',
  cpp: 'cpp',
};

app.post('/api/execute', async (req, res) => {
  const { language, code, stdin = '' } = req.body;

  if (!language || !code) {
    return res.status(400).json({ error: 'missing_fields', message: 'language and code are required' });
  }

  const sandboxType = LANGUAGE_MAP[language];
  if (!sandboxType) {
    return res.status(400).json({ error: 'unsupported_language', message: `Language "${language}" is not supported` });
  }

  const payload = JSON.stringify({
    sandbox: sandboxType,
    code,
    stdin,
    timeout: Math.floor(EXECUTION_TIMEOUT_MS / 1000),
  });

  const options = {
    hostname: MICROSANDBOX_HOST,
    port: MICROSANDBOX_PORT,
    path: '/execute',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    },
  };

  const startTime = Date.now();

  const proxyReq = http.request(options, (proxyRes) => {
    let body = '';
    proxyRes.on('data', (chunk) => (body += chunk));
    proxyRes.on('end', () => {
      try {
        const result = JSON.parse(body);
        const executionTimeMs = Date.now() - startTime;
        res.json({
          stdout: result.stdout ?? '',
          stderr: result.stderr ?? '',
          exitCode: result.exit_code ?? result.exitCode ?? 0,
          executionTimeMs,
          language,
        });
      } catch (e) {
        res.status(500).json({ error: 'parse_error', message: 'Failed to parse Microsandbox response' });
      }
    });
  });

  const timeout = setTimeout(() => {
    proxyReq.destroy();
    res.status(504).json({ error: 'timeout', message: 'Code execution timed out after 30 seconds' });
  }, EXECUTION_TIMEOUT_MS);

  proxyReq.on('error', (err) => {
    clearTimeout(timeout);
    if (err.code === 'ECONNREFUSED') {
      res.status(503).json({
        error: 'execution_unavailable',
        message:
          'Microsandbox daemon is not running. Start it with: microsandbox daemon start',
      });
    } else {
      res.status(500).json({ error: 'proxy_error', message: err.message });
    }
  });

  proxyReq.on('response', () => clearTimeout(timeout));
  proxyReq.write(payload);
  proxyReq.end();
});

app.get('/health', (_req, res) => res.json({ status: 'ok', proxy: 'coding-execution-proxy' }));

app.listen(PORT, () => {
  console.log(`\n✅ Coding Execution Proxy running on http://localhost:${PORT}`);
  console.log('   Proxying to Microsandbox daemon at localhost:5555\n');
});
