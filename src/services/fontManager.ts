import type { CustomFontEntry } from '../types/editor';

export const BUILTIN_FONTS: CustomFontEntry[] = [
  {
    id: 'builtin-sans',
    family: "'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', 'Helvetica Neue', Arial, sans-serif",
    label: '默认黑体 (无衬线)',
    source: 'builtin',
  },
  {
    id: 'builtin-serif',
    family: "'Songti SC', 'SimSun', 'Noto Serif SC', Georgia, serif",
    label: '经典宋体 (衬线)',
    source: 'builtin',
  },
  {
    id: 'builtin-kai',
    family: "'Kaiti SC', 'KaiTi', 'STKaiti', 'LXGW WenKai', cursive, serif",
    label: '楷体 / 手写风格',
    source: 'builtin',
  },
  {
    id: 'builtin-round',
    family: "'YouYuan', 'PingFang SC', 'Hiragino Maru Gothic ProN', 'Nunito', sans-serif",
    label: '圆体 / 柔和无衬线',
    source: 'builtin',
  },
  {
    id: 'builtin-mono',
    family: "'JetBrains Mono', 'Consolas', 'SFMono-Regular', 'Courier New', monospace",
    label: '等宽字体 (数字/代码)',
    source: 'builtin',
  },
  {
    id: 'builtin-impact',
    family: "'Impact', 'Arial Black', 'Microsoft YaHei', sans-serif",
    label: '醒目海报粗体',
    source: 'builtin',
  },
];

const DB_NAME = 'magictext-custom-fonts';
const STORE_NAME = 'fonts';
const DB_VERSION = 1;

interface StoredFontRecord {
  id: string;
  family: string;
  label: string;
  fileName: string;
  data: ArrayBuffer;
  createdAt: number;
}

function openFontDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open font DB'));
  });
}

async function saveFontRecord(record: StoredFontRecord): Promise<void> {
  try {
    const db = await openFontDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal in private browsing / restricted environments
  }
}

async function deleteFontRecord(id: string): Promise<void> {
  try {
    const db = await openFontDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors
  }
}

async function loadAllFontRecords(): Promise<StoredFontRecord[]> {
  try {
    const db = await openFontDb();
    const records = await new Promise<StoredFontRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredFontRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return records;
  } catch {
    return [];
  }
}

function sanitizeFamilyName(fileName: string): string {
  const base = fileName.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').trim();
  const cleaned = base.replace(/["'\\;{}()]/g, '').replace(/\s+/g, ' ');
  return cleaned || `CustomFont-${Date.now().toString(36)}`;
}

async function registerFontFace(family: string, data: ArrayBuffer): Promise<void> {
  if (typeof FontFace === 'undefined' || !document.fonts) {
    throw new Error('当前浏览器不支持 FontFace API');
  }
  const face = new FontFace(family, data);
  const loaded = await face.load();
  document.fonts.add(loaded);
  await document.fonts.ready;
}

/**
 * Import a local .ttf / .otf / .woff / .woff2 font file (desktop & Android compatible),
 * register it in document.fonts, and persist it in IndexedDB for offline reuse.
 */
export async function importLocalFontFile(file: File): Promise<CustomFontEntry> {
  const validExt = /\.(ttf|otf|woff|woff2)$/i.test(file.name);
  if (!validExt) {
    throw new Error('请选择有效的字体文件（支持 .ttf / .otf / .woff / .woff2）');
  }

  const buffer = await file.arrayBuffer();
  const rawName = sanitizeFamilyName(file.name);
  const id = `file-font-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const family = `MT_${rawName}`;

  await registerFontFace(family, buffer.slice(0));

  await saveFontRecord({
    id,
    family,
    label: `${rawName} (本地文件)`,
    fileName: file.name,
    data: buffer,
    createdAt: Date.now(),
  });

  return {
    id,
    family,
    label: `${rawName} (本地文件)`,
    source: 'file',
    fileName: file.name,
  };
}

/**
 * Restore previously imported local font files from IndexedDB on startup.
 */
export async function restorePersistedFonts(): Promise<CustomFontEntry[]> {
  const records = await loadAllFontRecords();
  const restored: CustomFontEntry[] = [];

  for (const rec of records) {
    try {
      await registerFontFace(rec.family, rec.data);
      restored.push({
        id: rec.id,
        family: rec.family,
        label: rec.label,
        source: 'file',
        fileName: rec.fileName,
      });
    } catch {
      // Skip corrupted font records
    }
  }
  return restored;
}

export async function removePersistedFont(id: string): Promise<void> {
  await deleteFontRecord(id);
}
