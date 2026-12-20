// Optional server-side thumbnail generator using ffmpeg, cached in DATA_DIR/thumbs/.
// Generates 480px JPEG thumbnails so large libraries and H.265/HEVC clips load
// instantly in every browser. Falls back gracefully if ffmpeg is unavailable.

import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const IMAGE_EXT = /\.(jpe?g|png)$/i;

export class ThumbService {
  constructor({ enabled, dataDir, concurrency = 2, width = 480, logger = console }) {
    this.enabled = enabled;
    this.thumbsDir = path.join(dataDir, 'thumbs');
    this.concurrency = concurrency;
    this.width = width;
    this.logger = logger;
    this.ffmpegAvailable = false;
    this.inFlight = new Map();
    this.queue = [];
    this.active = 0;
  }

  async init() {
    if (!this.enabled) return false;
    try {
      await execFileAsync('ffmpeg', ['-version'], { timeout: 5000 });
      await fs.mkdir(this.thumbsDir, { recursive: true });
      this.ffmpegAvailable = true;
      this.logger.log('[thumbs] ffmpeg detected — server-side thumbnail caching enabled');
    } catch {
      this.ffmpegAvailable = false;
      this.logger.log('[thumbs] ffmpeg not found — browser will generate thumbnails client-side');
    }
    return this.ffmpegAvailable;
  }

  isReady() {
    return this.enabled && this.ffmpegAvailable;
  }

  thumbPath(id) {
    return path.join(this.thumbsDir, `${id}.jpg`);
  }

  async getOrCreate(entry, absPath) {
    if (!this.isReady()) return null;
    const outPath = this.thumbPath(entry.id);

    try {
      const st = await fs.stat(outPath);
      if (st.size > 0) return outPath;
    } catch {
      // Cache miss — generate below.
    }

    if (this.inFlight.has(entry.id)) {
      return this.inFlight.get(entry.id);
    }

    const promise = this.#enqueue(() => this.#generate(entry, absPath, outPath)).finally(() => {
      this.inFlight.delete(entry.id);
    });
    this.inFlight.set(entry.id, promise);
    return promise;
  }

  async prune(validIds) {
    if (!this.isReady()) return 0;
    let removed = 0;
    try {
      const files = await fs.readdir(this.thumbsDir);
      for (const f of files) {
        if (!f.endsWith('.jpg')) continue;
        const id = f.slice(0, -4);
        if (!validIds.has(id)) {
          await fs.unlink(path.join(this.thumbsDir, f)).catch(() => {});
          removed++;
        }
      }
    } catch {
      // Ignore if thumbs dir doesn't exist yet.
    }
    return removed;
  }

  #enqueue(fn) {
    return new Promise((resolve) => {
      this.queue.push({ fn, resolve });
      this.#pump();
    });
  }

  #pump() {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const job = this.queue.shift();
      this.active++;
      Promise.resolve()
        .then(job.fn)
        .then(job.resolve, () => job.resolve(null))
        .finally(() => {
          this.active--;
          this.#pump();
        });
    }
  }

  async #generate(entry, absPath, outPath) {
    const tmpPath = `${outPath}.${process.pid}.${Date.now()}.tmp.jpg`;
    const isPhoto = IMAGE_EXT.test(entry.name);
    const scaleFilter = `scale='min(${this.width},iw)':-2`;

    const buildArgs = (seekSec) => {
      const args = ['-hide_banner', '-loglevel', 'error', '-y'];
      if (!isPhoto && seekSec > 0) args.push('-ss', seekSec.toFixed(2));
      args.push('-i', absPath, '-frames:v', '1', '-vf', scaleFilter, '-q:v', '4', '-f', 'mjpeg', tmpPath);
      return args;
    };

    try {
      const seekSec = isPhoto ? 0 : Math.min(1.5, ((entry.duration || 4) / 4));
      try {
        await execFileAsync('ffmpeg', buildArgs(seekSec), { timeout: 20000 });
      } catch {
        // Fallback: retry at 0s in case seeking past first keyframe failed on short/broken clips.
        if (isPhoto || seekSec === 0) throw new Error('ffmpeg failed');
        await execFileAsync('ffmpeg', buildArgs(0), { timeout: 20000 });
      }

      const st = await fs.stat(tmpPath);
      if (st.size === 0) {
        await fs.unlink(tmpPath).catch(() => {});
        return null;
      }
      await fs.rename(tmpPath, outPath);
      return outPath;
    } catch {
      await fs.unlink(tmpPath).catch(() => {});
      return null;
    }
  }
}
