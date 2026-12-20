// TripFrame Self-Hosted Server
// Serves the TripFrame web app, auto-ingests a mounted footage folder, streams
// media with HTTP Range support, caches thumbnails via ffmpeg, and pushes live
// library updates over Server-Sent Events (SSE).

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig } from './config.js';
import { AuthService } from './auth.js';
import { LibraryIndexer } from './indexer.js';
import { ThumbService } from './thumbs.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.ts': 'video/mp2t',
  '.avi': 'video/x-msvideo',
  '.mkv': 'video/x-matroska',
};

function mimeFor(filePath) {
  return MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 16 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('Body too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!total) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function safeDownloadName(name) {
  return name.replace(/["\\\r\n]/g, '_');
}

function parseRange(rangeHeader, fileSize) {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
  const spec = rangeHeader.slice(6).split(',')[0].trim();
  const dash = spec.indexOf('-');
  if (dash < 0) return 'invalid';

  const startStr = spec.slice(0, dash).trim();
  const endStr = spec.slice(dash + 1).trim();

  let start;
  let end;
  if (startStr === '') {
    const suffix = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return 'invalid';
    start = Math.max(0, fileSize - suffix);
    end = fileSize - 1;
  } else {
    start = Number.parseInt(startStr, 10);
    end = endStr === '' ? fileSize - 1 : Number.parseInt(endStr, 10);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || start >= fileSize) {
      return 'invalid';
    }
    end = Math.min(end, fileSize - 1);
  }
  return { start, end };
}

async function streamFile(req, res, absPath, { contentType, cacheControl, downloadName } = {}) {
  let st;
  try {
    st = await fsp.stat(absPath);
    if (!st.isFile()) return false;
  } catch {
    return false;
  }

  const size = st.size;
  const mtimeMs = Math.floor(st.mtimeMs);
  const etag = `"${size.toString(16)}-${mtimeMs.toString(16)}"`;
  const lastModified = new Date(mtimeMs).toUTCString();

  const headers = {
    'Content-Type': contentType || mimeFor(absPath),
    'Accept-Ranges': 'bytes',
    ETag: etag,
    'Last-Modified': lastModified,
    'Cache-Control': cacheControl || 'private, max-age=3600',
  };

  if (downloadName) {
    headers['Content-Disposition'] = `attachment; filename="${safeDownloadName(downloadName)}"`;
  }

  if (req.headers['if-none-match'] === etag && !req.headers.range) {
    res.writeHead(304, headers);
    res.end();
    return true;
  }

  const range = parseRange(req.headers.range, size);
  if (range === 'invalid') {
    res.writeHead(416, { 'Content-Range': `bytes */${size}` });
    res.end();
    return true;
  }

  let status = 200;
  let start = 0;
  let end = size - 1;

  if (range) {
    status = 206;
    start = range.start;
    end = range.end;
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    headers['Content-Length'] = end - start + 1;
  } else {
    headers['Content-Length'] = size;
  }

  res.writeHead(status, headers);
  if (req.method === 'HEAD' || size === 0) {
    res.end();
    return true;
  }

  const stream = fs.createReadStream(absPath, { start, end });
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(500);
    res.destroy();
  });
  req.on('close', () => stream.destroy());
  stream.pipe(res);
  return true;
}

export function createAppServer(config = loadConfig(), logger = console) {
  const authService = new AuthService({
    dataDir: config.dataDir,
    enabled: config.authEnabled !== false,
    logger,
  });

  const thumbService = new ThumbService({
    enabled: config.serverThumbs,
    dataDir: config.dataDir,
    concurrency: config.thumbConcurrency,
    width: config.thumbWidth,
    logger,
  });

  const indexer = new LibraryIndexer({
    footageDir: config.footageDir,
    dataDir: config.dataDir,
    libraryName: config.libraryName,
    scanIntervalSec: config.scanIntervalSec,
    watchEnabled: config.watchEnabled,
    settleSeconds: config.settleSeconds,
    followSymlinks: config.followSymlinks,
    thumbService,
    logger,
  });

  const sseClients = new Set();

  function broadcast(event, payload) {
    const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(msg);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  indexer.on('update', (payload) => broadcast('library', payload));

  const heartbeat = setInterval(() => {
    for (const res of sseClients) {
      try {
        res.write(': ping\n\n');
      } catch {
        sseClients.delete(res);
      }
    }
  }, 25000);
  heartbeat.unref?.();

  const distRoot = path.resolve(config.distDir);
  const distRootWithSep = distRoot.endsWith(path.sep) ? distRoot : distRoot + path.sep;

  function resolveStaticPath(pathname) {
    let rel = pathname;
    if (rel === '/app' || rel === '/app/') rel = '/app/index.html';
    else if (rel.endsWith('/')) rel = `${rel}index.html`;

    const normalized = path.posix.normalize(rel).replace(/^\/+/, '');
    if (normalized === '..' || normalized.startsWith('../')) return null;
    const abs = path.resolve(distRoot, ...normalized.split('/'));
    if (abs !== distRoot && !abs.startsWith(distRootWithSep)) return null;
    return abs;
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const { pathname } = url;
      const method = req.method || 'GET';

      // --- API routes ---

      if (pathname === '/api/health' && (method === 'GET' || method === 'HEAD')) {
        return sendJson(res, 200, {
          status: 'ok',
          authEnabled: authService.enabled,
          needsSetup: authService.needsSetup(),
          fileCount: indexer.entries.size,
          ffmpeg: thumbService.isReady(),
        });
      }

      if (pathname === '/api/auth/status' && method === 'GET') {
        return sendJson(res, 200, authService.getStatus(req));
      }

      if (pathname === '/api/auth/setup' && method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          return sendJson(res, 400, { error: 'Invalid request body' });
        }
        const result = await authService.setupPassword(body.password, body.confirmPassword, req);
        if (!result.ok) return sendJson(res, result.status, { error: result.error });
        return sendJson(
          res,
          200,
          { ok: true, authenticated: true, needsSetup: false },
          result.cookie ? { 'Set-Cookie': result.cookie } : {},
        );
      }

      if (pathname === '/api/auth/login' && method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          return sendJson(res, 400, { error: 'Invalid request body' });
        }
        const result = await authService.login(body.password, req);
        if (!result.ok) return sendJson(res, result.status, { error: result.error });
        return sendJson(
          res,
          200,
          { ok: true, authenticated: true, needsSetup: false },
          result.cookie ? { 'Set-Cookie': result.cookie } : {},
        );
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        const cookie = await authService.logout(req);
        return sendJson(res, 200, { ok: true, authenticated: false }, { 'Set-Cookie': cookie });
      }

      // All remaining /api/* routes require authentication when auth is enabled.
      if (pathname.startsWith('/api/') && !authService.isAuthenticated(req)) {
        return sendJson(res, 401, {
          error: authService.needsSetup() ? 'Password setup required' : 'Authentication required',
          needsSetup: authService.needsSetup(),
        });
      }

      if (pathname === '/api/library' && method === 'GET') {
        return sendJson(res, 200, indexer.getSnapshot());
      }

      if (pathname === '/api/rescan' && method === 'POST') {
        const result = await indexer.scan('manual');
        return sendJson(res, 200, { ok: true, ...result });
      }

      if (pathname === '/api/events' && method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ version: indexer.version })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      if (pathname.startsWith('/api/media/') && (method === 'GET' || method === 'HEAD')) {
        let relPath;
        try {
          relPath = pathname
            .slice('/api/media/'.length)
            .split('/')
            .map((seg) => decodeURIComponent(seg))
            .join('/');
        } catch {
          return sendJson(res, 400, { error: 'Malformed media path' });
        }

        const absPath = indexer.resolveSafePath(relPath);
        if (!absPath) return sendJson(res, 403, { error: 'Forbidden' });

        // Only serve media files discovered in the library (prevents serving arbitrary non-media files).
        const entry = indexer.getByPath(relPath);
        if (!entry) return sendJson(res, 404, { error: 'Not found' });

        const download = url.searchParams.get('download') === '1';
        const served = await streamFile(req, res, absPath, {
          cacheControl: 'private, max-age=3600',
          downloadName: download ? entry.name : null,
        });
        if (!served) return sendJson(res, 404, { error: 'File unavailable' });
        return;
      }

      if (pathname.startsWith('/api/thumb/') && (method === 'GET' || method === 'HEAD')) {
        const id = pathname.slice('/api/thumb/'.length).replace(/\.jpg$/i, '');
        if (!/^[a-f0-9]{16,64}$/i.test(id)) return sendJson(res, 400, { error: 'Invalid thumbnail id' });

        const entry = indexer.getById(id);
        if (!entry || !thumbService.isReady()) {
          res.writeHead(404);
          res.end();
          return;
        }

        const absPath = indexer.resolveSafePath(entry.path);
        if (!absPath) {
          res.writeHead(404);
          res.end();
          return;
        }

        const thumbPath = await thumbService.getOrCreate(entry, absPath);
        if (!thumbPath) {
          res.writeHead(404);
          res.end();
          return;
        }

        const served = await streamFile(req, res, thumbPath, {
          contentType: 'image/jpeg',
          cacheControl: 'public, max-age=31536000, immutable',
        });
        if (!served) {
          res.writeHead(404);
          res.end();
        }
        return;
      }

      // --- Frontend static routes ---

      if (pathname === '/' || pathname === '/app') {
        res.writeHead(302, { Location: `/app/${url.search}` });
        res.end();
        return;
      }

      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405);
        res.end();
        return;
      }

      let decodedPath;
      try {
        decodedPath = decodeURIComponent(pathname);
      } catch {
        res.writeHead(400);
        res.end();
        return;
      }

      const staticAbs = resolveStaticPath(decodedPath);
      if (staticAbs) {
        const isHashedAsset = decodedPath.startsWith('/assets/');
        const served = await streamFile(req, res, staticAbs, {
          cacheControl: isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
        });
        if (served) return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    } catch (err) {
      logger.error('[http] request error:', err);
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Internal server error' });
      }
    }
  });

  return {
    server,
    authService,
    indexer,
    thumbService,
    async start() {
      await authService.init();
      await thumbService.init();
      await indexer.start();
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(config.port, config.host, resolve);
      });
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : config.port;
      logger.log(`[server] TripFrame self-hosted listening on http://${config.host}:${port}/app/`);
      logger.log(`[server] Footage folder: ${config.footageDir} (scan interval: ${config.scanIntervalSec}s)`);
      return port;
    },
    async stop() {
      clearInterval(heartbeat);
      for (const res of sseClients) {
        try {
          res.end();
        } catch {
          // ignore
        }
      }
      sseClients.clear();
      await indexer.stop();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const app = createAppServer();
  app.start().catch((err) => {
    console.error('[server] Fatal startup error:', err);
    process.exit(1);
  });

  const shutdown = (sig) => {
    console.log(`[server] Received ${sig}, shutting down...`);
    app
      .stop()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
