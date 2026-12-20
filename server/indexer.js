// Auto-ingestion engine: recursively scans FOOTAGE_DIR, waits for actively written
// files to settle, caches MP4 durations in DATA_DIR/index.json, watches for live
// changes (fs.watch + Unraid FUSE-safe periodic polling), and emits update events.

import crypto from 'node:crypto';
import EventEmitter from 'node:events';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { readMp4Duration } from './mp4-meta.js';

export const VIDEO_EXT = /\.(mp4|mov|ts|avi|mkv)$/i;
export const IMAGE_EXT = /\.(jpe?g|png)$/i;
const SKIP_DIR = /^(\.|@eaDir$|#recycle$|System Volume Information$|\$RECYCLE\.BIN$|LOST\.DIR$)/i;

export function isMediaName(name) {
  return !name.startsWith('.') && (VIDEO_EXT.test(name) || IMAGE_EXT.test(name));
}

export function makeFileId(relPath, size, lastModified) {
  return crypto
    .createHash('sha256')
    .update(`${relPath}|${size}|${lastModified}`)
    .digest('hex')
    .slice(0, 20);
}

export class LibraryIndexer extends EventEmitter {
  constructor({
    footageDir,
    dataDir,
    libraryName,
    scanIntervalSec = 30,
    watchEnabled = true,
    settleSeconds = 3,
    followSymlinks = false,
    thumbService = null,
    logger = console,
  }) {
    super();
    this.footageDir = path.resolve(footageDir);
    this.dataDir = path.resolve(dataDir);
    this.indexPath = path.join(this.dataDir, 'index.json');
    this.libraryName = libraryName;
    this.scanIntervalSec = scanIntervalSec;
    this.watchEnabled = watchEnabled;
    this.settleMs = settleSeconds * 1000;
    this.followSymlinks = followSymlinks;
    this.thumbService = thumbService;
    this.logger = logger;

    this.entries = new Map(); // relPath -> { id, path, name, size, lastModified, duration }
    this.byId = new Map(); // id -> entry
    this.pending = new Map(); // relPath -> { size, lastModified, seenAt }
    this.version = 0;
    this.updatedAt = null;
    this.scanning = false;
    this.scanPromise = null;
    this.rescanQueued = false;

    this.watcher = null;
    this.pollTimer = null;
    this.debounceTimer = null;
    this.settleTimer = null;
    this.stopped = false;
  }

  async start() {
    this.stopped = false;
    await this.#loadCache();
    await this.scan('startup');
    this.#startWatcher();
    this.#startPolling();
  }

  async stop() {
    this.stopped = true;
    clearTimeout(this.debounceTimer);
    clearTimeout(this.settleTimer);
    clearInterval(this.pollTimer);
    this.debounceTimer = null;
    this.settleTimer = null;
    this.pollTimer = null;
    if (this.watcher) {
      try {
        this.watcher.close();
      } catch {
        // Ignore close errors.
      }
      this.watcher = null;
    }
    if (this.scanPromise) {
      await this.scanPromise.catch(() => {});
    }
  }

  getSnapshot() {
    const files = [...this.entries.values()].sort((a, b) => a.path.localeCompare(b.path));
    return {
      mode: 'selfhost',
      folder: this.libraryName,
      version: this.version,
      updatedAt: this.updatedAt,
      scanning: this.scanning,
      serverThumbs: !!this.thumbService?.isReady(),
      files,
    };
  }

  getById(id) {
    return this.byId.get(id) || null;
  }

  getByPath(relPath) {
    return this.entries.get(relPath) || null;
  }

  resolveSafePath(relPath) {
    if (!relPath || relPath.includes('\0')) return null;
    const normalized = path.posix.normalize(relPath).replace(/^\/+/, '');
    if (normalized === '..' || normalized.startsWith('../')) return null;
    const abs = path.resolve(this.footageDir, ...normalized.split('/'));
    const rootWithSep = this.footageDir.endsWith(path.sep) ? this.footageDir : this.footageDir + path.sep;
    if (!abs.startsWith(rootWithSep)) return null;
    return abs;
  }

  scheduleScan(reason = 'watch', delayMs = 1500) {
    if (this.stopped) return;
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      this.scan(reason).catch((err) => this.logger.error('[ingest] scan error:', err));
    }, delayMs);
  }

  async scan(reason = 'manual') {
    if (this.stopped) return { added: 0, removed: 0, changed: 0, count: this.entries.size, version: this.version };
    if (this.scanPromise) {
      this.rescanQueued = true;
      return this.scanPromise;
    }

    this.scanning = true;
    this.scanPromise = this.#runScan(reason)
      .finally(() => {
        this.scanning = false;
        this.scanPromise = null;
        if (this.rescanQueued && !this.stopped) {
          this.rescanQueued = false;
          this.scheduleScan('queued', 250);
        }
      });

    return this.scanPromise;
  }

  async #runScan(reason) {
    const started = Date.now();
    const discovered = new Map();
    let rootAccessible = true;

    try {
      const st = await fsp.stat(this.footageDir);
      if (!st.isDirectory()) {
        rootAccessible = false;
        this.logger.warn(`[ingest] FOOTAGE_DIR is not a directory: ${this.footageDir}`);
      }
    } catch {
      rootAccessible = false;
      this.logger.warn(`[ingest] FOOTAGE_DIR not accessible yet: ${this.footageDir}`);
    }

    if (rootAccessible) {
      await this.#walk(this.footageDir, '', discovered);
    }

    const now = Date.now();
    const nextEntries = new Map();
    const toProbe = [];
    let hasPending = false;

    for (const [relPath, meta] of discovered) {
      const existing = this.entries.get(relPath);
      if (existing && existing.size === meta.size && existing.lastModified === meta.lastModified) {
        nextEntries.set(relPath, existing);
        this.pending.delete(relPath);
        continue;
      }

      // Guard against ingesting half-written files currently being copied/synced.
      const recentlyModified = this.settleMs > 0 && now - meta.lastModified < this.settleMs;
      if (recentlyModified) {
        const prevPending = this.pending.get(relPath);
        const settled =
          prevPending &&
          prevPending.size === meta.size &&
          prevPending.lastModified === meta.lastModified &&
          now - prevPending.seenAt >= this.settleMs;

        if (!settled) {
          if (!prevPending || prevPending.size !== meta.size || prevPending.lastModified !== meta.lastModified) {
            this.pending.set(relPath, { size: meta.size, lastModified: meta.lastModified, seenAt: now });
          }
          hasPending = true;
          // Preserve previous indexed version if it existed until new write settles.
          if (existing) nextEntries.set(relPath, existing);
          continue;
        }
      }

      this.pending.delete(relPath);
      toProbe.push({ relPath, meta, existed: !!existing });
    }

    // Remove pending entries that disappeared.
    for (const key of this.pending.keys()) {
      if (!discovered.has(key)) this.pending.delete(key);
    }

    // Probe MP4 durations with bounded concurrency (fast local disk reads).
    if (toProbe.length > 0) {
      let cursor = 0;
      const workerCount = Math.min(8, toProbe.length);
      await Promise.all(
        Array.from({ length: workerCount }, async () => {
          while (cursor < toProbe.length && !this.stopped) {
            const item = toProbe[cursor++];
            const duration = VIDEO_EXT.test(item.meta.name)
              ? await readMp4Duration(item.meta.absPath, item.meta.size)
              : null;
            const entry = {
              id: makeFileId(item.relPath, item.meta.size, item.meta.lastModified),
              path: item.relPath,
              name: item.meta.name,
              size: item.meta.size,
              lastModified: item.meta.lastModified,
              duration,
            };
            nextEntries.set(item.relPath, entry);
          }
        }),
      );
    }

    // Compute diff.
    let added = 0;
    let changed = 0;
    let removed = 0;

    for (const [relPath, entry] of nextEntries) {
      const prev = this.entries.get(relPath);
      if (!prev) added++;
      else if (prev.id !== entry.id) changed++;
    }
    for (const relPath of this.entries.keys()) {
      if (!nextEntries.has(relPath)) removed++;
    }

    const modified = added > 0 || changed > 0 || removed > 0;
    this.entries = nextEntries;
    this.byId = new Map();
    for (const entry of nextEntries.values()) this.byId.set(entry.id, entry);

    if (modified || this.version === 0) {
      if (modified) this.version++;
      this.updatedAt = new Date().toISOString();
      await this.#saveCache();
      if (removed > 0 || changed > 0) {
        await this.thumbService?.prune(new Set(this.byId.keys()));
      }
    }

    if (modified || reason === 'startup') {
      const elapsed = Date.now() - started;
      this.logger.log(
        `[ingest] (${reason}) ${this.entries.size} file(s) indexed (+${added} ~${changed} -${removed}) in ${elapsed}ms`,
      );
    }

    if (modified) {
      this.emit('update', {
        version: this.version,
        count: this.entries.size,
        added,
        changed,
        removed,
        updatedAt: this.updatedAt,
      });
    }

    if (hasPending && !this.stopped) {
      clearTimeout(this.settleTimer);
      this.settleTimer = setTimeout(() => {
        this.settleTimer = null;
        this.scan('settle').catch((err) => this.logger.error('[ingest] settle scan error:', err));
      }, Math.max(500, this.settleMs));
    }

    return { added, changed, removed, count: this.entries.size, version: this.version };
  }

  async #walk(absDir, relPrefix, out) {
    let dirents;
    try {
      dirents = await fsp.readdir(absDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const d of dirents) {
      if (this.stopped) return;
      const name = d.name;
      const absPath = path.join(absDir, name);

      let isDir = d.isDirectory();
      let isFile = d.isFile();
      if (d.isSymbolicLink()) {
        if (!this.followSymlinks) continue;
        try {
          const st = await fsp.stat(absPath);
          isDir = st.isDirectory();
          isFile = st.isFile();
        } catch {
          continue;
        }
      }

      if (isDir) {
        if (!SKIP_DIR.test(name)) {
          await this.#walk(absPath, `${relPrefix}${name}/`, out);
        }
      } else if (isFile && isMediaName(name)) {
        try {
          const st = await fsp.stat(absPath);
          if (st.size <= 0) continue;
          const relPath = `${relPrefix}${name}`;
          out.set(relPath, {
            absPath,
            name,
            size: st.size,
            lastModified: Math.floor(st.mtimeMs),
          });
        } catch {
          // File may have been moved or removed mid-scan.
        }
      }
    }
  }

  #startWatcher() {
    if (!this.watchEnabled || this.stopped) return;
    try {
      if (!fs.existsSync(this.footageDir)) return;
      this.watcher = fs.watch(this.footageDir, { recursive: true, persistent: false }, (_eventType, filename) => {
        if (filename && String(filename).split(/[\\/]/).some((part) => SKIP_DIR.test(part))) return;
        this.scheduleScan('watch', 1500);
      });
      this.watcher.on('error', (err) => {
        this.logger.warn(`[ingest] fs.watch disabled (${err.code || err.message}); continuing with polling`);
        try {
          this.watcher?.close();
        } catch {
          // ignore
        }
        this.watcher = null;
      });
      this.logger.log(`[ingest] Watching ${this.footageDir} for live changes`);
    } catch (err) {
      this.logger.warn(`[ingest] fs.watch unavailable (${err.code || err.message}); using polling every ${this.scanIntervalSec}s`);
      this.watcher = null;
    }
  }

  #startPolling() {
    if (this.scanIntervalSec <= 0 || this.stopped) return;
    this.pollTimer = setInterval(() => {
      if (!this.watcher && this.watchEnabled && fs.existsSync(this.footageDir)) {
        this.#startWatcher();
      }
      this.scan('poll').catch((err) => this.logger.error('[ingest] poll scan error:', err));
    }, this.scanIntervalSec * 1000);
    this.pollTimer.unref?.();
  }

  async #loadCache() {
    try {
      const raw = await fsp.readFile(this.indexPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed?.version && Array.isArray(parsed.files)) {
        for (const f of parsed.files) {
          if (f?.path && f?.id && Number.isFinite(f.size) && Number.isFinite(f.lastModified)) {
            this.entries.set(f.path, f);
            this.byId.set(f.id, f);
          }
        }
        this.version = Number(parsed.version) || 0;
        this.updatedAt = parsed.updatedAt || null;
        this.logger.log(`[ingest] Loaded ${this.entries.size} cached entry(s) from ${this.indexPath}`);
      }
    } catch {
      // Fresh start — no cache yet.
    }
  }

  async #saveCache() {
    try {
      await fsp.mkdir(this.dataDir, { recursive: true });
      const payload = JSON.stringify({
        version: this.version,
        updatedAt: this.updatedAt,
        files: [...this.entries.values()],
      });
      const tmp = `${this.indexPath}.${process.pid}.tmp`;
      await fsp.writeFile(tmp, payload, 'utf8');
      await fsp.rename(tmp, this.indexPath);
    } catch (err) {
      this.logger.warn(`[ingest] Could not persist index cache (${err.code || err.message})`);
    }
  }
}
