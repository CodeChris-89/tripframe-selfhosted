// Client adapter for TripFrame's self-hosted auto-ingest server.
// Presents remote server files with the same interface (name, size, lastModified,
// slice().arrayBuffer()) that TripFrame's MP4 parser, audio scanner, and merger expect,
// while letting <video>, <img>, and downloads stream directly over HTTP Range requests.

function encodeMediaPath(relPath) {
  return relPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function fetchRangeBuffer(url, start, end) {
  if (end <= start) return new ArrayBuffer(0);
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end - 1}` },
  });
  if (!res.ok && res.status !== 206) {
    throw new Error(`HTTP ${res.status} reading ${url}`);
  }
  const buf = await res.arrayBuffer();
  // If a reverse proxy stripped the Range header and returned 200 OK with the full file,
  // slice out the exact requested byte range so MP4 parsing still works.
  if (res.status === 200 && buf.byteLength > end - start) {
    return buf.slice(start, end);
  }
  return buf;
}

export function createRemoteFile(entry, serverThumbs = false) {
  const url = `/api/media/${encodeMediaPath(entry.path)}`;
  const size = Number(entry.size) || 0;

  return {
    id: entry.id,
    name: entry.name,
    size,
    lastModified: Number(entry.lastModified) || 0,
    type: '',
    url,
    downloadUrl: `${url}?download=1`,
    thumbUrl: serverThumbs && entry.id ? `/api/thumb/${entry.id}.jpg` : null,
    duration: typeof entry.duration === 'number' && Number.isFinite(entry.duration) ? entry.duration : null,
    isRemote: true,
    slice(start = 0, end = size) {
      let s = start < 0 ? Math.max(0, size + start) : Math.min(size, start);
      let e = end < 0 ? Math.max(0, size + end) : Math.min(size, end);
      if (e < s) e = s;
      return {
        size: e - s,
        arrayBuffer: () => fetchRangeBuffer(url, s, e),
      };
    },
    arrayBuffer() {
      return fetchRangeBuffer(url, 0, size);
    },
  };
}

export async function fetchAuthStatus() {
  try {
    const res = await fetch('/api/auth/status', { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function setupPassword(password, confirmPassword) {
  const res = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, confirmPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Setup failed (${res.status})`);
  return data;
}

export async function loginWithPassword(password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Sign in failed (${res.status})`);
  return data;
}

export async function logoutServer() {
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
}

export async function fetchServerLibrary() {
  try {
    const res = await fetch('/api/library', { cache: 'no-store' });
    if (res.status === 401) {
      const err = new Error('Authentication required');
      err.status = 401;
      throw err;
    }
    if (!res.ok) return null;
    const data = await res.json();
    return data?.mode === 'selfhost' ? data : null;
  } catch (err) {
    if (err?.status === 401) throw err;
    return null;
  }
}

export async function triggerRescan() {
  const res = await fetch('/api/rescan', { method: 'POST' });
  if (res.status === 401) {
    const err = new Error('Authentication required');
    err.status = 401;
    throw err;
  }
  if (!res.ok) throw new Error(`Rescan failed (${res.status})`);
  return res.json();
}

export function subscribeServerEvents(onUpdate) {
  if (typeof EventSource === 'undefined') return null;
  const es = new EventSource('/api/events');
  es.addEventListener('library', (event) => {
    try {
      onUpdate(JSON.parse(event.data));
    } catch {
      onUpdate({});
    }
  });
  return es;
}
