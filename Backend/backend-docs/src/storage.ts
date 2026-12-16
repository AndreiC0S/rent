import { randomBytes } from "crypto";
import { mkdir, writeFile, readFile, unlink, rename } from "fs/promises";
import path from "path";

const ROOT = path.resolve(
  process.env.DRIVE_ROOT || path.join(process.cwd(), "..", "data", "drive"),
);

function safeJoin(kind: "templates" | "contracts" | "images" | "tmp", name: string) {
  if (!/^[a-zA-Z0-9._-]+$/.test(name))
    throw new Error("Nume de fișier invalid.");
  const full = path.resolve(ROOT, kind, name);
  const base = path.resolve(ROOT, kind);
  if (!full.startsWith(base + path.sep) && full !== base)
    throw new Error("Acces invalid la fișier.");
  return full;
}

export async function ensureDrive() {
  await mkdir(path.join(ROOT, "templates"), { recursive: true });
  await mkdir(path.join(ROOT, "contracts"), { recursive: true });
  await mkdir(path.join(ROOT, "images"), { recursive: true });
  await mkdir(path.join(ROOT, "tmp"), { recursive: true });
}

export function newStorageKey(ext = ".docx") {
  return randomBytes(16).toString("hex") + (ext.startsWith(".") ? ext : "." + ext);
}

export async function saveBuffer(
  kind: "templates" | "contracts" | "images",
  buffer: Buffer,
  ext = ".docx",
) {
  await ensureDrive();
  const key = newStorageKey(ext);
  await writeFile(safeJoin(kind, key), buffer);
  return key;
}

export async function readStored(
  kind: "templates" | "contracts" | "images",
  key: string,
) {
  return readFile(safeJoin(kind, key));
}

export async function deleteStored(
  kind: "templates" | "contracts" | "images",
  key: string,
) {
  try {
    await unlink(safeJoin(kind, key));
  } catch {
    /* missing file is fine on cleanup */
  }
}

export async function withTempFile<T>(
  buffer: Buffer,
  work: (tmpPath: string) => Promise<T>,
) {
  await ensureDrive();
  const key = newStorageKey(".tmp");
  const tmpPath = safeJoin("tmp", key);
  await writeFile(tmpPath, buffer);
  try {
    return await work(tmpPath);
  } finally {
    try {
      await unlink(tmpPath);
    } catch {
      /* ignore */
    }
  }
}

export async function moveTempTo(
  kind: "templates" | "contracts",
  tmpName: string,
  finalName: string,
) {
  await rename(safeJoin("tmp", tmpName), safeJoin(kind, finalName));
}
