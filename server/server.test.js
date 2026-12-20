import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAppServer } from './index.js';
import { readMp4Duration } from './mp4-meta.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoDir = path.resolve(__dirname, '../public/demo');

const silentLogger = { log() {}, warn() {}, error() {} };

async function withTempDirs(fn) {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'tripframe-test-'));
  const footageDir = path.join(base, 'footage');
  const dataDir = path.join(base, 'data');
  const distDir = path.join(base, 'dist');
  await fs.mkdir(path.join(footageDir, 'Movie', 'RO'), { recursive: true });
  await fs.mkdir(dataDir, { recursive: true });
  await fs.mkdir(path.join(distDir, 'app'), { recursive: true });
  await fs.writeFile(path.join(distDir, 'app', 'index.html'), '<!doctype html><html><body>TripFrame</body></html>');
  try {
    return await fn({ base, footageDir, dataDir, distDir });
  } finally {
    await fs.rm(base, { recursive: true, force: true });
  }
}

test('mp4-meta: reads accurate duration from real demo Viofo MP4', async () => {
  const sample = path.join(demoDir, 'Movie', '2026_1017_165841_066930F.MP4');
  const st = await fs.stat(sample);
  const dur = await readMp4Duration(sample, st.size);
  assert.ok(typeof dur === 'number' && dur > 5 && dur < 20, `expected ~10s duration, got ${dur}`);
});

test('server: auto-ingests mounted folder, streams byte ranges, blocks traversal, and detects live updates', async () => {
  await withTempDirs(async ({ footageDir, dataDir, distDir }) => {
    const srcFront = path.join(demoDir, 'Movie', '2026_1017_165841_066930F.MP4');
    const srcRear = path.join(demoDir, 'Movie', '2026_1017_165841_066931R.MP4');
    const srcEvent = path.join(demoDir, 'Movie', 'RO', '2026_1017_165946_066934F.MP4');

    const destFront = path.join(footageDir, 'Movie', '2026_1017_165841_066930F.MP4');
    const destRear = path.join(footageDir, 'Movie', '2026_1017_165841_066931R.MP4');
    await fs.copyFile(srcFront, destFront);
    await fs.copyFile(srcRear, destRear);
    // Backdate mtimes slightly so initial scan ingests immediately even with settleSeconds=1.
    const past = new Date(Date.now() - 5000);
    await fs.utimes(destFront, past, past);
    await fs.utimes(destRear, past, past);

    // Junk files that must be skipped.
    await fs.mkdir(path.join(footageDir, '@eaDir'), { recursive: true });
    await fs.writeFile(path.join(footageDir, '@eaDir', '2026_1017_165841_066930F.MP4'), 'junk');
    await fs.writeFile(path.join(footageDir, 'secret.txt'), 'not media');

    const app = createAppServer(
      {
        host: '127.0.0.1',
        port: 0,
        footageDir,
        dataDir,
        distDir,
        libraryName: 'Unraid Dashcam',
        scanIntervalSec: 0,
        watchEnabled: false,
        settleSeconds: 1,
        serverThumbs: false,
        thumbConcurrency: 1,
        thumbWidth: 480,
        followSymlinks: false,
        authEnabled: false,
      },
      silentLogger,
    );

    const port = await app.start();
    const base = `http://127.0.0.1:${port}`;

    try {
      // 1. Root redirects to /app/
      const rootRes = await fetch(`${base}/`, { redirect: 'manual' });
      assert.equal(rootRes.status, 302);
      assert.equal(rootRes.headers.get('location'), '/app/');

      // 2. Health endpoint
      const health = await (await fetch(`${base}/api/health`)).json();
      assert.equal(health.status, 'ok');
      assert.equal(health.fileCount, 2);

      // 3. Library endpoint returns both clips with durations, skipping @eaDir and non-media
      const lib = await (await fetch(`${base}/api/library`)).json();
      assert.equal(lib.mode, 'selfhost');
      assert.equal(lib.folder, 'Unraid Dashcam');
      assert.equal(lib.files.length, 2);
      assert.ok(lib.files.every((f) => typeof f.duration === 'number' && f.duration > 5));

      // 4. Range streaming returns 206 with exact bytes
      const mediaUrl = `${base}/api/media/Movie/2026_1017_165841_066930F.MP4`;
      const rangeRes = await fetch(mediaUrl, { headers: { Range: 'bytes=0-15' } });
      assert.equal(rangeRes.status, 206);
      assert.equal(rangeRes.headers.get('accept-ranges'), 'bytes');
      const rangeBuf = new Uint8Array(await rangeRes.arrayBuffer());
      assert.equal(rangeBuf.length, 16);
      // MP4 starts with ftyp box at bytes 4..8
      assert.equal(String.fromCharCode(...rangeBuf.slice(4, 8)), 'ftyp');

      // 5. Invalid range returns 416
      const badRange = await fetch(mediaUrl, { headers: { Range: 'bytes=999999999-' } });
      assert.equal(badRange.status, 416);

      // 6. Path traversal and non-media access blocked
      const travRes = await fetch(`${base}/api/media/%2e%2e/secret.txt`);
      assert.ok(travRes.status === 403 || travRes.status === 404);
      const nonMediaRes = await fetch(`${base}/api/media/secret.txt`);
      assert.equal(nonMediaRes.status, 404);

      // 7. Live ingestion via rescan detects new clip in RO/ folder
      const destEvent = path.join(footageDir, 'Movie', 'RO', '2026_1017_165946_066934F.MP4');
      await fs.copyFile(srcEvent, destEvent);
      await fs.utimes(destEvent, past, past);

      const rescan = await (await fetch(`${base}/api/rescan`, { method: 'POST' })).json();
      assert.equal(rescan.ok, true);
      assert.equal(rescan.added, 1);
      assert.equal(rescan.count, 3);

      // 8. Index cache written to DATA_DIR/index.json
      const cached = JSON.parse(await fs.readFile(path.join(dataDir, 'index.json'), 'utf8'));
      assert.equal(cached.files.length, 3);

      // 9. Deletion detection
      await fs.unlink(destRear);
      const rescan2 = await (await fetch(`${base}/api/rescan`, { method: 'POST' })).json();
      assert.equal(rescan2.removed, 1);
      assert.equal(rescan2.count, 2);
    } finally {
      await app.stop();
    }
  });
});

test('server: generates cached ffmpeg thumbnail and pushes SSE library update', async () => {
  await withTempDirs(async ({ footageDir, dataDir, distDir }) => {
    const srcFront = path.join(demoDir, 'Movie', '2026_1017_165841_066930F.MP4');
    const destFront = path.join(footageDir, 'Movie', '2026_1017_165841_066930F.MP4');
    await fs.copyFile(srcFront, destFront);
    const past = new Date(Date.now() - 5000);
    await fs.utimes(destFront, past, past);

    const app = createAppServer(
      {
        host: '127.0.0.1',
        port: 0,
        footageDir,
        dataDir,
        distDir,
        libraryName: 'Thumb Test',
        scanIntervalSec: 0,
        watchEnabled: false,
        settleSeconds: 0,
        serverThumbs: true,
        thumbConcurrency: 1,
        thumbWidth: 480,
        followSymlinks: false,
        authEnabled: false,
      },
      silentLogger,
    );

    const port = await app.start();
    const base = `http://127.0.0.1:${port}`;

    try {
      const lib = await (await fetch(`${base}/api/library`)).json();
      assert.equal(lib.files.length, 1);

      if (lib.serverThumbs) {
        const thumbRes = await fetch(`${base}/api/thumb/${lib.files[0].id}.jpg`);
        assert.equal(thumbRes.status, 200);
        assert.equal(thumbRes.headers.get('content-type'), 'image/jpeg');
        const jpg = new Uint8Array(await thumbRes.arrayBuffer());
        // JPEG magic bytes FF D8 FF
        assert.equal(jpg[0], 0xff);
        assert.equal(jpg[1], 0xd8);
        assert.equal(jpg[2], 0xff);
      }

      // Connect SSE and verify live library event arrives on new file ingest
      const sseController = new AbortController();
      const sseRes = await fetch(`${base}/api/events`, { signal: sseController.signal });
      assert.equal(sseRes.status, 200);
      const reader = sseRes.body.getReader();
      const dec = new TextDecoder();

      // Read initial connected event
      const first = await reader.read();
      assert.match(dec.decode(first.value), /event: connected/);

      // Copy a second clip and trigger rescan
      const srcRear = path.join(demoDir, 'Movie', '2026_1017_165841_066931R.MP4');
      await fs.copyFile(srcRear, path.join(footageDir, 'Movie', '2026_1017_165841_066931R.MP4'));
      const scanPromise = fetch(`${base}/api/rescan`, { method: 'POST' });

      const next = await reader.read();
      const chunk = dec.decode(next.value);
      assert.match(chunk, /event: library/);
      assert.match(chunk, /"added":1/);

      await scanPromise;
      sseController.abort();
    } finally {
      await app.stop();
    }
  });
});

test('tripframe mp4 reader works over HTTP Range requests (GPS + fps)', async () => {
  const { readInfo } = await import('../src/mp4.js');
  const { createRemoteFile } = await import('../src/server.js');

  await withTempDirs(async ({ footageDir, dataDir, distDir }) => {
    const srcFront = path.join(demoDir, 'Movie', '2026_1017_165841_066930F.MP4');
    const destFront = path.join(footageDir, 'Movie', '2026_1017_165841_066930F.MP4');
    await fs.copyFile(srcFront, destFront);

    const app = createAppServer(
      {
        host: '127.0.0.1',
        port: 0,
        footageDir,
        dataDir,
        distDir,
        libraryName: 'Range Test',
        scanIntervalSec: 0,
        watchEnabled: false,
        settleSeconds: 0,
        serverThumbs: false,
        thumbConcurrency: 1,
        thumbWidth: 480,
        followSymlinks: false,
        authEnabled: false,
      },
      silentLogger,
    );

    const port = await app.start();
    const base = `http://127.0.0.1:${port}`;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (input, init) =>
      origFetch(typeof input === 'string' && input.startsWith('/') ? `${base}${input}` : input, init);

    try {
      const lib = await (await origFetch(`${base}/api/library`)).json();
      const remoteFile = createRemoteFile(lib.files[0], false);
      const info = await readInfo(remoteFile);
      assert.ok(info.fps && info.fps > 10, `expected fps > 10, got ${info.fps}`);
      assert.ok(info.duration && info.duration > 5, `expected duration > 5, got ${info.duration}`);
      assert.ok(info.gps.length > 0, `expected embedded Novatek GPS points, got ${info.gps.length}`);
    } finally {
      globalThis.fetch = origFetch;
      await app.stop();
    }
  });
});

test('auth: first visitor sets password, locks APIs until logged in, persists hash, supports logout', async () => {
  await withTempDirs(async ({ footageDir, dataDir, distDir }) => {
    const app = createAppServer(
      {
        host: '127.0.0.1',
        port: 0,
        footageDir,
        dataDir,
        distDir,
        libraryName: 'Protected',
        scanIntervalSec: 0,
        watchEnabled: false,
        settleSeconds: 0,
        serverThumbs: false,
        authEnabled: true,
      },
      silentLogger,
    );

    const port = await app.start();
    const base = `http://127.0.0.1:${port}`;

    try {
      // 1. Initial status requires first-run setup
      const status1 = await (await fetch(`${base}/api/auth/status`)).json();
      assert.equal(status1.needsSetup, true);
      assert.equal(status1.authenticated, false);

      // 2. Protected APIs reject unauthenticated callers
      assert.equal((await fetch(`${base}/api/library`)).status, 401);
      assert.equal((await fetch(`${base}/api/rescan`, { method: 'POST' })).status, 401);
      assert.equal((await fetch(`${base}/api/events`)).status, 401);
      assert.equal((await fetch(`${base}/api/health`)).status, 200);

      // 3. Setup validation (too short / mismatch)
      const shortRes = await fetch(`${base}/api/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'short', confirmPassword: 'short' }),
      });
      assert.equal(shortRes.status, 400);

      const mismatchRes = await fetch(`${base}/api/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'correct-horse-battery', confirmPassword: 'different-password' }),
      });
      assert.equal(mismatchRes.status, 400);

      // 4. First valid setup succeeds and issues HttpOnly session cookie
      const setupRes = await fetch(`${base}/api/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'super-secret-password', confirmPassword: 'super-secret-password' }),
      });
      assert.equal(setupRes.status, 200);
      const setCookie = setupRes.headers.get('set-cookie') || '';
      assert.match(setCookie, /tf_session=/);
      assert.match(setCookie, /HttpOnly/i);
      const cookie = setCookie.split(';')[0];

      // 5. auth.json never stores the plaintext password
      const authRaw = await fs.readFile(path.join(dataDir, 'auth.json'), 'utf8');
      assert.ok(!authRaw.includes('super-secret-password'));

      // 6. Second setup attempt is rejected with 409 Conflict
      const setupAgain = await fetch(`${base}/api/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'another-password', confirmPassword: 'another-password' }),
      });
      assert.equal(setupAgain.status, 409);

      // 7. Authenticated request succeeds
      const libRes = await fetch(`${base}/api/library`, { headers: { Cookie: cookie } });
      assert.equal(libRes.status, 200);

      // 8. Logout invalidates the session
      const logoutRes = await fetch(`${base}/api/auth/logout`, {
        method: 'POST',
        headers: { Cookie: cookie },
      });
      assert.equal(logoutRes.status, 200);
      assert.equal((await fetch(`${base}/api/library`, { headers: { Cookie: cookie } })).status, 401);

      // 9. Wrong password returns 401, right password logs back in
      const badLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'wrong-password' }),
      });
      assert.equal(badLogin.status, 401);

      const goodLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'super-secret-password' }),
      });
      assert.equal(goodLogin.status, 200);
      const newCookie = (goodLogin.headers.get('set-cookie') || '').split(';')[0];
      assert.equal((await fetch(`${base}/api/library`, { headers: { Cookie: newCookie } })).status, 200);
    } finally {
      await app.stop();
    }
  });
});
