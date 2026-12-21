import { inflateRawSync } from "zlib";

/**
 * Cititor minimal de ZIP pentru arhivele descărcate din SPV (XML-ul facturii + semnătura MF).
 * Fără dependențe: citim directorul central și decomprimăm cu zlib, cu limită fixă de ieșire,
 * ca o arhivă stricată sau malițioasă să nu poată umple memoria.
 */
export type ZipEntry = { name: string; data: () => Buffer };

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

export function readZip(buf: Buffer, maxEntryBytes: number): ZipEntry[] {
  // Sfârșitul directorului central e în ultimii 22 + 65535 octeți (comentariul arhivei).
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Arhiva ANAF este invalidă.");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (count > 50) throw new Error("Arhiva ANAF are prea multe fișiere.");
  const entries: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== CENTRAL) throw new Error("Arhiva ANAF este invalidă.");
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    p += 46 + nameLen + extraLen + commentLen;
    entries.push({
      name,
      data: () => {
        if (local + 30 > buf.length || buf.readUInt32LE(local) !== LOCAL) throw new Error("Arhiva ANAF este invalidă.");
        const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
        if (start + compSize > buf.length) throw new Error("Arhiva ANAF este trunchiată.");
        const raw = buf.subarray(start, start + compSize);
        if (method === 0) {
          if (raw.length > maxEntryBytes) throw new Error("Fișierul din arhivă este prea mare.");
          return Buffer.from(raw);
        }
        if (method !== 8) throw new Error("Arhiva ANAF folosește o compresie necunoscută.");
        try {
          return inflateRawSync(raw, { maxOutputLength: maxEntryBytes });
        } catch {
          throw new Error("Fișierul din arhivă este prea mare sau stricat.");
        }
      },
    });
  }
  return entries;
}
