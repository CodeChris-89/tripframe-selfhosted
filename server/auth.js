// Single-password authentication with first-run setup for TripFrame Self-Hosted.
// Uses only Node built-in crypto (scrypt + timingSafeEqual + SHA-256 hashed session tokens).
// Credentials and hashed sessions are persisted to DATA_DIR/auth.json (mode 0600).

import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);

export const SESSION_COOKIE = 'tf_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MIN_PASSWORD_LEN = 8;
const MAX_FAILED_ATTEMPTS = 10;
const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function parseCookies(header) {
  const out = Object.create(null);
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req) {
  if (req.socket?.encrypted) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

function clientKey(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'unknown';
}

export class AuthService {
  constructor({ dataDir, enabled = true, logger = console }) {
    this.dataDir = path.resolve(dataDir);
    this.authPath = path.join(this.dataDir, 'auth.json');
    this.enabled = enabled;
    this.logger = logger;

    this.salt = null;
    this.hash = null;
    this.createdAt = null;
    this.sessions = new Map(); // tokenHash -> expiresAtMs
    this.failures = new Map(); // clientIp -> { count, resetAt }
  }

  async init() {
    if (!this.enabled) {
      this.logger.log('[auth] Password protection disabled via AUTH_ENABLED=false');
      return;
    }
    try {
      const raw = await fsp.readFile(this.authPath, 'utf8');
      const data = JSON.parse(raw);
      if (data?.salt && data?.hash) {
        this.salt = String(data.salt);
        this.hash = String(data.hash);
        this.createdAt = data.createdAt || null;
        if (data.sessions && typeof data.sessions === 'object') {
          const now = Date.now();
          for (const [tokenHash, expiresAt] of Object.entries(data.sessions)) {
            if (Number.isFinite(expiresAt) && expiresAt > now) {
              this.sessions.set(tokenHash, expiresAt);
            }
          }
        }
        this.logger.log('[auth] Loaded password configuration from', this.authPath);
      } else {
        this.logger.log('[auth] No password configured yet — first visitor will set the password');
      }
    } catch {
      this.logger.log('[auth] First-run setup required — open the WebUI to set a password');
    }
  }

  needsSetup() {
    return this.enabled && !(this.salt && this.hash);
  }

  isAuthenticated(req) {
    if (!this.enabled) return true;
    if (this.needsSetup()) return false;
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    if (!token) return false;
    const tokenHash = sha256(token);
    const expiresAt = this.sessions.get(tokenHash);
    if (!expiresAt) return false;
    if (expiresAt <= Date.now()) {
      this.sessions.delete(tokenHash);
      return false;
    }
    return true;
  }

  getStatus(req) {
    return {
      authEnabled: this.enabled,
      needsSetup: this.needsSetup(),
      authenticated: this.isAuthenticated(req),
      minPasswordLength: MIN_PASSWORD_LEN,
    };
  }

  async setupPassword(password, confirmPassword, req) {
    if (!this.enabled) {
      return { ok: false, status: 400, error: 'Authentication is disabled.' };
    }
    if (!this.needsSetup()) {
      return { ok: false, status: 409, error: 'Password is already configured.' };
    }
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LEN) {
      return { ok: false, status: 400, error: `Password must be at least ${MIN_PASSWORD_LEN} characters.` };
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return { ok: false, status: 400, error: 'Passwords do not match.' };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const derived = await scryptAsync(password, salt, 64);
    this.salt = salt;
    this.hash = derived.toString('hex');
    this.createdAt = new Date().toISOString();
    this.sessions.clear();

    const cookie = await this.#issueSession(req);
    await this.#save();
    this.logger.log('[auth] Initial password configured successfully');
    return { ok: true, status: 200, cookie };
  }

  async login(password, req) {
    if (!this.enabled) {
      return { ok: true, status: 200, cookie: null };
    }
    if (this.needsSetup()) {
      return { ok: false, status: 409, error: 'Password has not been set up yet.' };
    }

    const ip = clientKey(req);
    const rate = this.#checkRateLimit(ip);
    if (!rate.allowed) {
      return {
        ok: false,
        status: 429,
        error: `Too many failed attempts. Try again in ${rate.retryAfterSec}s.`,
      };
    }

    if (typeof password !== 'string' || !password.length) {
      this.#recordFailure(ip);
      return { ok: false, status: 401, error: 'Invalid password.' };
    }

    const derived = await scryptAsync(password, this.salt, 64);
    const expected = Buffer.from(this.hash, 'hex');
    const valid = derived.length === expected.length && crypto.timingSafeEqual(derived, expected);

    if (!valid) {
      this.#recordFailure(ip);
      return { ok: false, status: 401, error: 'Invalid password.' };
    }

    this.failures.delete(ip);
    const cookie = await this.#issueSession(req);
    await this.#save();
    return { ok: true, status: 200, cookie };
  }

  async logout(req) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    if (token) {
      this.sessions.delete(sha256(token));
      await this.#save();
    }
    return this.#clearCookie(req);
  }

  #checkRateLimit(ip) {
    const entry = this.failures.get(ip);
    if (!entry) return { allowed: true, retryAfterSec: 0 };
    const now = Date.now();
    if (now >= entry.resetAt) {
      this.failures.delete(ip);
      return { allowed: true, retryAfterSec: 0 };
    }
    if (entry.count >= MAX_FAILED_ATTEMPTS) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  #recordFailure(ip) {
    const now = Date.now();
    const entry = this.failures.get(ip);
    if (!entry || now >= entry.resetAt) {
      this.failures.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    } else {
      entry.count++;
    }
  }

  async #issueSession(req) {
    this.#pruneSessions();
    const token = crypto.randomBytes(32).toString('base64url');
    this.sessions.set(sha256(token), Date.now() + SESSION_TTL_MS);
    const secure = isHttpsRequest(req) ? '; Secure' : '';
    const maxAge = Math.floor(SESSION_TTL_MS / 1000);
    return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
  }

  #clearCookie(req) {
    const secure = isHttpsRequest(req) ? '; Secure' : '';
    return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
  }

  #pruneSessions() {
    const now = Date.now();
    for (const [tokenHash, expiresAt] of this.sessions) {
      if (expiresAt <= now) this.sessions.delete(tokenHash);
    }
  }

  async #save() {
    this.#pruneSessions();
    await fsp.mkdir(this.dataDir, { recursive: true });
    const payload = JSON.stringify(
      {
        version: 1,
        salt: this.salt,
        hash: this.hash,
        createdAt: this.createdAt,
        sessions: Object.fromEntries(this.sessions),
      },
      null,
      2,
    );
    const tmp = `${this.authPath}.${process.pid}.${Date.now()}.tmp`;
    await fsp.writeFile(tmp, payload, { encoding: 'utf8', mode: 0o600 });
    await fsp.rename(tmp, this.authPath);
  }
}
