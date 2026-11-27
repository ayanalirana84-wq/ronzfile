import type {
  BreadcrumbItem,
  FileCategory,
  FileTypeGroup,
  SortDirection,
  SortField,
  VaultFile,
  VaultFolder,
} from '../types/files';

export const DEFAULT_PASSCODE = '1133';
export const MAX_FILE_SIZE_BYTES = 5242880; // 5 MiB (matches firebase-blueprint.json)
export const CHUNK_RAW_BYTES = 450 * 1024; // ~600 KB base64 per chunk (< 750,000 char rule limit)

export const BLUEPRINT_LIMITS = {
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  FOLDER_NAME_MAX_LENGTH: 80,
  FILE_NAME_MAX_LENGTH: 180,
  MIME_TYPE_MAX_LENGTH: 120,
  DISPLAY_NAME_MAX_LENGTH: 100,
  MAX_CHUNKS: 12,
} as const;

export function verifyPasscodeFormat(passcode: string): boolean {
  return /^\d{4,8}$/.test(passcode);
}

export async function hashPasscode(passcode: string): Promise<string> {
  const encoded = new TextEncoder().encode(`ronzfile:${passcode}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return idx === 0 ? `${Math.round(val)} B` : `${val.toFixed(val >= 10 ? 1 : 2)} ${units[idx]}`;
}

export function formatShortDate(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestampMs));
}

export function getFileExtension(name: string): string {
  const trimmed = name.trim();
  const dot = trimmed.lastIndexOf('.');
  if (dot <= 0 || dot === trimmed.length - 1) return '';
  return trimmed.slice(dot + 1).toLowerCase();
}

export function getFileTypeGroup(mimeType: string, name: string): FileTypeGroup {
  const mime = mimeType.toLowerCase();
  const ext = getFileExtension(name);

  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext)) {
    return 'images';
  }
  if (
    mime.startsWith('audio/') ||
    mime.startsWith('video/') ||
    ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'mp4', 'webm', 'mov', 'mkv'].includes(ext)
  ) {
    return 'media';
  }
  if (
    mime.includes('zip') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    ['zip', 'tar', 'gz', 'rar', '7z'].includes(ext)
  ) {
    return 'archives';
  }
  if (
    mime.startsWith('text/') ||
    mime.includes('pdf') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('word') ||
    mime.includes('document') ||
    mime.includes('spreadsheet') ||
    mime.includes('presentation') ||
    ['pdf', 'txt', 'md', 'csv', 'json', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'rtf', 'ts', 'tsx', 'js', 'html', 'css'].includes(ext)
  ) {
    return 'documents';
  }
  return 'other';
}

export function isTextPreviewable(mimeType: string, name: string): boolean {
  const mime = mimeType.toLowerCase();
  const ext = getFileExtension(name);
  return (
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('javascript') ||
    ['txt', 'md', 'csv', 'json', 'xml', 'yaml', 'yml', 'log', 'ts', 'tsx', 'js', 'jsx', 'html', 'css', 'svg'].includes(ext)
  );
}

export function getTypeBadgeLabel(mimeType: string, name: string): string {
  const ext = getFileExtension(name);
  if (ext) return ext.toUpperCase().slice(0, 5);
  if (mimeType.includes('/')) {
    return mimeType.split('/')[1].toUpperCase().slice(0, 5);
  }
  return 'FILE';
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${cleanPrefix}_${rand}`.slice(0, BLUEPRINT_LIMITS.ID_MAX_LENGTH);
}

export function sanitizeFileName(rawName: string): string {
  const trimmed = rawName.trim().replace(/[\r\n\0]/g, '');
  if (!trimmed) return 'untitled';
  return trimmed.slice(0, BLUEPRINT_LIMITS.FILE_NAME_MAX_LENGTH);
}

export function sanitizeFolderName(rawName: string): string {
  const trimmed = rawName.trim().replace(/[\r\n\0/\\]/g, '');
  return trimmed.slice(0, BLUEPRINT_LIMITS.FOLDER_NAME_MAX_LENGTH);
}

export function validateUploadFile(file: {
  name: string;
  size: number;
  type: string;
}): { ok: true } | { ok: false; error: string } {
  const cleanName = sanitizeFileName(file.name);
  if (!cleanName) {
    return { ok: false, error: 'File name cannot be empty.' };
  }
  if (!Number.isFinite(file.size) || file.size < 0) {
    return { ok: false, error: 'Invalid file size.' };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `"${cleanName}" (${formatBytes(file.size)}) exceeds the ${formatBytes(MAX_FILE_SIZE_BYTES)} per-file limit.`,
    };
  }
  return { ok: true };
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  let binary = '';
  const blockSize = 0x8000;
  for (let i = 0; i < bytes.length; i += blockSize) {
    const slice = bytes.subarray(i, i + blockSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  if (!b64) return new Uint8Array(0);
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function splitBytesIntoChunks(bytes: Uint8Array, chunkSize = CHUNK_RAW_BYTES): string[] {
  if (bytes.length === 0) return [''];
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, offset + chunkSize);
    chunks.push(bytesToBase64(slice));
  }
  return chunks;
}

export function joinBase64Chunks(chunks: string[]): Uint8Array {
  const byteParts = chunks.map((chunk) => base64ToBytes(chunk));
  const totalLen = byteParts.reduce((acc, part) => acc + part.length, 0);
  const combined = new Uint8Array(totalLen);
  let offset = 0;
  for (const part of byteParts) {
    combined.set(part, offset);
    offset += part.length;
  }
  return combined;
}

export function buildBreadcrumbs(folders: VaultFolder[], currentFolderId: string): BreadcrumbItem[] {
  const crumbs: BreadcrumbItem[] = [{ id: 'root', name: 'All Files' }];
  if (currentFolderId === 'root') return crumbs;

  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain: BreadcrumbItem[] = [];
  const visited = new Set<string>();
  let cursor: string | undefined = currentFolderId;

  while (cursor && cursor !== 'root' && !visited.has(cursor)) {
    visited.add(cursor);
    const folder = byId.get(cursor);
    if (!folder) break;
    chain.unshift({ id: folder.id, name: folder.name });
    cursor = folder.parentId;
  }

  return [...crumbs, ...chain];
}

export function filterFolders(
  folders: VaultFolder[],
  parentId: string,
  searchQuery: string,
  category: FileCategory
): VaultFolder[] {
  if (category !== 'all') return [];
  const q = searchQuery.trim().toLowerCase();
  const visible = q
    ? folders.filter((f) => f.name.toLowerCase().includes(q))
    : folders.filter((f) => f.parentId === parentId);

  return [...visible].sort((a, b) => a.name.localeCompare(b.name));
}

export function filterAndSortFiles(
  files: VaultFile[],
  options: {
    folderId: string;
    category: FileCategory;
    searchQuery: string;
    sortField: SortField;
    sortDirection: SortDirection;
  }
): VaultFile[] {
  const q = options.searchQuery.trim().toLowerCase();

  const filtered = files.filter((file) => {
    if (q) {
      if (!file.name.toLowerCase().includes(q)) return false;
    } else if (options.category === 'all') {
      if (file.folderId !== options.folderId) return false;
    }

    if (options.category === 'starred') {
      return file.starred;
    }
    if (options.category !== 'all') {
      return getFileTypeGroup(file.mimeType, file.name) === options.category;
    }
    return true;
  });

  const dir = options.sortDirection === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    if (options.sortField === 'name') {
      return a.name.localeCompare(b.name) * dir;
    }
    if (options.sortField === 'size') {
      return (a.size - b.size) * dir;
    }
    return (a.updatedAt - b.updatedAt) * dir;
  });
}

export function calculateStorageSummary(files: VaultFile[]): {
  totalBytes: number;
  fileCount: number;
  starredCount: number;
} {
  let totalBytes = 0;
  let starredCount = 0;
  for (const file of files) {
    totalBytes += file.size;
    if (file.starred) starredCount += 1;
  }
  return {
    totalBytes,
    fileCount: files.length,
    starredCount,
  };
}

export interface UsageBreakdownItem {
  group: FileTypeGroup;
  label: string;
  bytes: number;
  count: number;
  percent: number;
}

const USAGE_LABELS: Record<FileTypeGroup, string> = {
  documents: 'Documents',
  images: 'Images',
  media: 'Audio & Video',
  archives: 'Archives',
  other: 'Other',
};

export function calculateUsageBreakdown(files: VaultFile[]): {
  totalBytes: number;
  totalCount: number;
  items: UsageBreakdownItem[];
} {
  const totals: Record<FileTypeGroup, { bytes: number; count: number }> = {
    documents: { bytes: 0, count: 0 },
    images: { bytes: 0, count: 0 },
    media: { bytes: 0, count: 0 },
    archives: { bytes: 0, count: 0 },
    other: { bytes: 0, count: 0 },
  };

  let totalBytes = 0;
  for (const file of files) {
    const group = getFileTypeGroup(file.mimeType, file.name);
    totals[group].bytes += file.size;
    totals[group].count += 1;
    totalBytes += file.size;
  }

  const order: FileTypeGroup[] = ['documents', 'images', 'media', 'archives', 'other'];
  const items: UsageBreakdownItem[] = order
    .map((group) => {
      const { bytes, count } = totals[group];
      const percent = totalBytes > 0 ? Math.round((bytes / totalBytes) * 1000) / 10 : 0;
      return {
        group,
        label: USAGE_LABELS[group],
        bytes,
        count,
        percent,
      };
    })
    .filter((item) => item.count > 0);

  return {
    totalBytes,
    totalCount: files.length,
    items,
  };
}

