import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function parseBool(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return !/^(0|false|no|off)$/i.test(String(value).trim());
}

function parseIntEnv(value, fallback, min = 0) {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n >= min ? n : fallback;
}

export function loadConfig(env = process.env) {
  const footageDir = path.resolve(env.FOOTAGE_DIR || '/footage');
  const dataDir = path.resolve(env.DATA_DIR || '/data');
  const distDir = path.resolve(env.DIST_DIR || path.join(rootDir, 'dist'));
  const baseName = path.basename(footageDir);
  const defaultName = baseName && baseName !== 'footage' ? baseName : 'Dashcam Footage';

  return {
    host: env.HOST || '0.0.0.0',
    port: parseIntEnv(env.PORT, 8080, 1),
    footageDir,
    dataDir,
    distDir,
    libraryName: (env.LIBRARY_NAME || '').trim() || defaultName,
    scanIntervalSec: parseIntEnv(env.SCAN_INTERVAL_SEC, 30, 0),
    watchEnabled: parseBool(env.WATCH_ENABLED, true),
    settleSeconds: parseIntEnv(env.SETTLE_SECONDS, 3, 0),
    serverThumbs: parseBool(env.SERVER_THUMBS, true),
    thumbConcurrency: parseIntEnv(env.THUMB_CONCURRENCY, 2, 1),
    thumbWidth: parseIntEnv(env.THUMB_WIDTH, 480, 120),
    followSymlinks: parseBool(env.FOLLOW_SYMLINKS, false),
    authEnabled: parseBool(env.AUTH_ENABLED, true),
  };
}
