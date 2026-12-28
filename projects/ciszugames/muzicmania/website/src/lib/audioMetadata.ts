/**
 * Detección de autor desde metadatos de audio exportado (ID3v1/ID3v2, MP4/M4A,
 * OGG/FLAC Vorbis, WAV INFO). Se ejecuta en el navegador sobre el archivo antes
 * de subirlo para bloquear la edición manual cuando el autor viene incrustado.
 */
export interface AudioMetadata {
  artist?: string;
  title?: string;
}

function cleanText(value: string): string {
  return value.replace(/\0/g, '').replace(/\s+/g, ' ').trim();
}

function decodeBytes(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 1) {
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2));
      }
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2));
      }
      return new TextDecoder('utf-16le').decode(bytes);
    }
    if (encoding === 2) return new TextDecoder('utf-16be').decode(bytes);
    if (encoding === 3) return new TextDecoder('utf-8').decode(bytes);
    return new TextDecoder('windows-1252').decode(bytes);
  } catch {
    return new TextDecoder('latin1').decode(bytes);
  }
}

function syncSafe(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] & 0x7f) << 21) | ((bytes[offset + 1] & 0x7f) << 14) | ((bytes[offset + 2] & 0x7f) << 7) | (bytes[offset + 3] & 0x7f);
}

function readId3v2(head: Uint8Array): AudioMetadata {
  if (head.length < 16 || head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return {};
  const version = head[3];
  const flags = head[5];
  const size = syncSafe(head, 6);
  const end = Math.min(head.length, 10 + size);
  let offset = 10;
  if (flags & 0x40) {
    if (offset + 4 > end) return {};
    const ext = version === 4 ? syncSafe(head, offset) : ((head[offset] << 24) | (head[offset + 1] << 16) | (head[offset + 2] << 8) | head[offset + 3]);
    offset += version === 4 ? ext : ext + 4;
  }
  const result: AudioMetadata = {};
  while (offset + 10 <= end) {
    const id = String.fromCharCode(head[offset], head[offset + 1], head[offset + 2], head[offset + 3]);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const frameSize = version === 4
      ? syncSafe(head, offset + 4)
      : ((head[offset + 4] << 24) | (head[offset + 5] << 16) | (head[offset + 6] << 8) | head[offset + 7]);
    if (frameSize <= 0 || offset + 10 + frameSize > end + 1) break;
    if (id === 'TPE1' || id === 'TPE2' || id === 'TIT2') {
      const frame = head.subarray(offset + 10, Math.min(head.length, offset + 10 + frameSize));
      if (frame.length > 1) {
        const encoding = frame[0];
        const text = cleanText(decodeBytes(frame.subarray(1), encoding));
        if (text) {
          if (id === 'TIT2') result.title = text;
          else if (!result.artist) result.artist = text;
        }
      }
    }
    offset += 10 + frameSize;
  }
  return result;
}

function readId3v1(tail: Uint8Array): AudioMetadata {
  if (tail.length < 128) return {};
  const start = tail.length - 128;
  if (tail[start] !== 0x54 || tail[start + 1] !== 0x41 || tail[start + 2] !== 0x47) return {};
  const decode = (from: number, to: number) => cleanText(new TextDecoder('latin1').decode(tail.subarray(start + from, start + to)));
  return { title: decode(3, 33) || undefined, artist: decode(33, 63) || undefined };
}

function findSequence(bytes: Uint8Array, needle: number[], from = 0, to = bytes.length): number {
  const end = Math.min(bytes.length, to) - needle.length;
  for (let i = from; i <= end; i += 1) {
    let ok = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (bytes[i + j] !== needle[j]) { ok = false; break; }
    }
    if (ok) return i;
  }
  return -1;
}

function readMp4Value(head: Uint8Array, atom: number[]): string {
  const idx = findSequence(head, atom);
  if (idx < 0) return '';
  const dataIdx = findSequence(head, [0x64, 0x61, 0x74, 0x61], idx + 4, Math.min(head.length, idx + 96));
  if (dataIdx < 0) return '';
  const start = dataIdx + 12;
  const raw = head.subarray(start, Math.min(head.length, start + 240));
  let length = 0;
  while (length < raw.length && raw[length] !== 0 && raw[length] >= 0x20) length += 1;
  if (length === 0) return '';
  try {
    return cleanText(new TextDecoder('utf-8').decode(raw.subarray(0, length)));
  } catch {
    return cleanText(new TextDecoder('latin1').decode(raw.subarray(0, length)));
  }
}

function readWavInfo(head: Uint8Array, id: string): string {
  const idx = findSequence(head, Array.from(id).map((char) => char.charCodeAt(0)));
  if (idx < 0 || idx + 8 > head.length) return '';
  const size = head[idx + 4] | (head[idx + 5] << 8) | (head[idx + 6] << 16) | (head[idx + 7] << 24);
  if (size <= 0 || size > 2048 || idx + 8 + size > head.length) return '';
  return cleanText(new TextDecoder('latin1').decode(head.subarray(idx + 8, idx + 8 + size)));
}

export async function probeAudioMetadata(file: File): Promise<AudioMetadata> {
  try {
    const head = new Uint8Array(await file.slice(0, Math.min(file.size, 512 * 1024)).arrayBuffer());
    let meta: AudioMetadata = {};
    const id3v2 = readId3v2(head);
    if (id3v2.artist || id3v2.title) meta = { ...id3v2 };
    if (!meta.artist && file.size > 128) {
      const tail = new Uint8Array(await file.slice(Math.max(0, file.size - 128), file.size).arrayBuffer());
      const id3v1 = readId3v1(tail);
      if (id3v1.artist) meta.artist = id3v1.artist;
      if (!meta.title && id3v1.title) meta.title = id3v1.title;
    }
    if (!meta.artist) {
      const text = new TextDecoder('latin1').decode(head);
      const match = text.match(/(?:^|[\x01\n\r])ARTIST=([^\r\n\0]+)/i) ?? text.match(/ARTIST=([^\r\n\0]+)/i);
      if (match) meta.artist = cleanText(match[1]);
      if (!meta.title) {
        const titleMatch = text.match(/(?:^|[\x01\n\r])TITLE=([^\r\n\0]+)/i) ?? text.match(/TITLE=([^\r\n\0]+)/i);
        if (titleMatch) meta.title = cleanText(titleMatch[1]);
      }
    }
    if (!meta.artist) {
      const mp4Artist = readMp4Value(head, [0xa9, 0x41, 0x52, 0x54]) || readMp4Value(head, [0x61, 0x41, 0x52, 0x54]);
      if (mp4Artist) meta.artist = mp4Artist;
      if (!meta.title) {
        const mp4Title = readMp4Value(head, [0xa9, 0x6e, 0x61, 0x6d]);
        if (mp4Title) meta.title = mp4Title;
      }
    }
    if (!meta.artist) {
      const wavArtist = readWavInfo(head, 'IART');
      if (wavArtist) meta.artist = wavArtist;
    }
    return { artist: meta.artist || undefined, title: meta.title || undefined };
  } catch {
    return {};
  }
}
