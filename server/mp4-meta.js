// Fast MP4/MOV duration reader for local files: reads only top-level box headers
// and the first 4 KB of the `moov` box to locate `mvhd`, matching TripFrame's src/mp4.js.

import fs from 'node:fs/promises';

const MP4_EXT = /\.(mp4|mov)$/i;

function ascii(buf, start, end) {
  return buf.toString('latin1', start, end);
}

async function readChunk(fh, pos, length) {
  const buf = Buffer.allocUnsafe(length);
  const { bytesRead } = await fh.read(buf, 0, length, pos);
  return buf.subarray(0, bytesRead);
}

/**
 * Reads clip duration in seconds from an MP4/MOV file's `mvhd` box.
 * Returns null if the file isn't MP4/MOV or has no readable `mvhd`.
 */
export async function readMp4Duration(filePath, fileSize) {
  if (!MP4_EXT.test(filePath) || !fileSize || fileSize < 16) return null;

  let fh;
  try {
    fh = await fs.open(filePath, 'r');
    let pos = 0;
    let boxes = 0;
    let moov = null;

    while (pos + 8 <= fileSize && boxes < 200) {
      const h = await readChunk(fh, pos, Math.min(16, fileSize - pos));
      if (h.length < 8) break;
      let size = h.readUInt32BE(0);
      const type = ascii(h, 4, 8);
      let header = 8;
      if (size === 1) {
        if (h.length < 16) break;
        size = Number(h.readBigUInt64BE(8));
        header = 16;
      } else if (size === 0) {
        size = fileSize - pos;
      }
      if (size < 8 || !/^[\x20-\x7e]{4}$/.test(type)) break;
      if (type === 'moov') {
        moov = { start: pos, size, header };
        break;
      }
      pos += size;
      boxes++;
    }

    if (!moov || moov.size <= moov.header + 20) return null;

    const moovHeadLen = Math.min(4096, moov.size - moov.header);
    const buf = await readChunk(fh, moov.start + moov.header, moovHeadLen);

    let offset = 0;
    while (offset + 8 <= buf.length) {
      let size = buf.readUInt32BE(offset);
      const type = ascii(buf, offset + 4, offset + 8);
      let header = 8;
      if (size === 1) {
        if (offset + 16 > buf.length) break;
        size = Number(buf.readBigUInt64BE(offset + 8));
        header = 16;
      } else if (size === 0) {
        size = buf.length - offset;
      }
      if (size < 8) break;

      if (type === 'mvhd') {
        const body = offset + header;
        if (body + 20 > buf.length) return null;
        const v1 = buf[body] === 1;
        if (v1 && body + 32 > buf.length) return null;
        const scale = buf.readUInt32BE(body + (v1 ? 20 : 12));
        const dur = v1 ? Number(buf.readBigUInt64BE(body + 24)) : buf.readUInt32BE(body + 16);
        return scale > 0 && Number.isFinite(dur) ? dur / scale : null;
      }
      offset += size;
    }

    return null;
  } catch {
    return null;
  } finally {
    await fh?.close().catch(() => {});
  }
}
