import { inflateRawSync } from "node:zlib";

export interface ZipEntry {
  name: string;
  read: () => Buffer;
}

const LOCAL_HEADER_SIG = 0x04034b50;
const CENTRAL_HEADER_SIG = 0x02014b50;
const END_RECORD_SIG = 0x06054b50;

/**
 * Minimal zero-dependency ZIP reader for Cricsheet archives (supports STORE & DEFLATE).
 */
export function readZipEntries(archive: Buffer): ZipEntry[] {
  // Locate End of Central Directory record (may carry an optional comment).
  const minOffset = Math.max(0, archive.length - 65_557);
  let eocdOffset = -1;
  for (let i = archive.length - 22; i >= minOffset; i--) {
    if (archive.readUInt32LE(i) === END_RECORD_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("Invalid ZIP archive: missing central directory");

  const entryCount = archive.readUInt16LE(eocdOffset + 10);
  const centralOffset = archive.readUInt32LE(eocdOffset + 16);
  const entries: ZipEntry[] = [];
  let cursor = centralOffset;

  for (let i = 0; i < entryCount; i++) {
    if (cursor + 46 > archive.length || archive.readUInt32LE(cursor) !== CENTRAL_HEADER_SIG) {
      throw new Error("Invalid ZIP archive: corrupt central directory entry");
    }
    const compression = archive.readUInt16LE(cursor + 10);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const fileNameLen = archive.readUInt16LE(cursor + 28);
    const extraLen = archive.readUInt16LE(cursor + 30);
    const commentLen = archive.readUInt16LE(cursor + 32);
    const localHeaderOffset = archive.readUInt32LE(cursor + 42);
    const name = archive.subarray(cursor + 46, cursor + 46 + fileNameLen).toString("utf8");
    cursor += 46 + fileNameLen + extraLen + commentLen;

    if (name.endsWith("/")) continue;
    entries.push({
      name,
      read() {
        if (
          localHeaderOffset + 30 > archive.length ||
          archive.readUInt32LE(localHeaderOffset) !== LOCAL_HEADER_SIG
        ) {
          throw new Error(`Invalid ZIP local header for ${name}`);
        }
        const localNameLen = archive.readUInt16LE(localHeaderOffset + 26);
        const localExtraLen = archive.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const payload = archive.subarray(dataStart, dataStart + compressedSize);
        if (compression === 0) return Buffer.from(payload);
        if (compression === 8) return inflateRawSync(payload);
        throw new Error(`Unsupported ZIP compression method ${compression} for ${name}`);
      },
    });
  }

  return entries;
}
