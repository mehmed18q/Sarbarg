/**
 * Writes ZIP archives (deflate, no ZIP64), enough for packaging an extension. Entries are stored
 * in the given order with a fixed timestamp, so the same files always give the same archive.
 */
import { crc32, deflateRawSync } from 'node:zlib';

const DEFLATE = 8;
const VERSION = 20;
const UTF8_NAMES = 1 << 11;
const FIXED_DOS_TIME = 0;
/** 2026-01-01 in MS-DOS date format: years since 1980, month, day. */
const FIXED_DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

/**
 * @param {{ name: string, data: Buffer }[]} entries  Names use forward slashes.
 * @returns {Buffer}
 */
export function createZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBytes = Buffer.from(name, 'utf8');
    const compressed = deflateRawSync(data, { level: 9 });
    const fields = {
      crc: crc32(data),
      compressedSize: compressed.length,
      size: data.length,
      nameLength: nameBytes.length,
    };

    // prettier-ignore
    const local = header(30, [
      [0x04034b50, 4], [VERSION, 2], [UTF8_NAMES, 2], [DEFLATE, 2], [FIXED_DOS_TIME, 2], [FIXED_DOS_DATE, 2],
      [fields.crc, 4], [fields.compressedSize, 4], [fields.size, 4], [fields.nameLength, 2], [0, 2],
    ]);
    // prettier-ignore
    const central = header(46, [
      [0x02014b50, 4], [VERSION, 2], [VERSION, 2], [UTF8_NAMES, 2], [DEFLATE, 2], [FIXED_DOS_TIME, 2],
      [FIXED_DOS_DATE, 2], [fields.crc, 4], [fields.compressedSize, 4], [fields.size, 4], [fields.nameLength, 2],
      [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4],
    ]);

    localParts.push(local, nameBytes, compressed);
    centralParts.push(central, nameBytes);
    offset += local.length + nameBytes.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  // prettier-ignore
  const end = header(22, [
    [0x06054b50, 4], [0, 2], [0, 2], [entries.length, 2], [entries.length, 2],
    [centralDirectory.length, 4], [offset, 4], [0, 2],
  ]);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

/** Little-endian fields of 2 or 4 bytes, written one after another. */
function header(length, fields) {
  const buffer = Buffer.alloc(length);
  let position = 0;
  for (const [value, size] of fields) {
    if (size === 2) buffer.writeUInt16LE(value, position);
    else buffer.writeUInt32LE(value >>> 0, position);
    position += size;
  }
  return buffer;
}
