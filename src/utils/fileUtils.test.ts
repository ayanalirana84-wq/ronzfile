import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_PASSCODE,
  MAX_FILE_SIZE_BYTES,
  buildBreadcrumbs,
  calculateStorageSummary,
  calculateUsageBreakdown,
  filterAndSortFiles,
  filterFolders,
  formatBytes,
  generateSafeId,
  getFileTypeGroup,
  hashPasscode,
  joinBase64Chunks,
  sanitizeFolderName,
  splitBytesIntoChunks,
  validateUploadFile,
  verifyPasscodeFormat,
} from './fileUtils';
import type { VaultFile, VaultFolder } from '../types/files';

test('hashPasscode produces consistent 64-char SHA-256 hex digest for 1133', async () => {
  const h1 = await hashPasscode(DEFAULT_PASSCODE);
  const h2 = await hashPasscode('1133');
  const h3 = await hashPasscode('1134');
  assert.equal(h1.length, 64);
  assert.match(h1, /^[a-f0-9]{64}$/);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('verifyPasscodeFormat validates 4-to-8 numeric digits', () => {
  assert.equal(verifyPasscodeFormat('1133'), true);
  assert.equal(verifyPasscodeFormat('12345678'), true);
  assert.equal(verifyPasscodeFormat('123'), false);
  assert.equal(verifyPasscodeFormat('113a'), false);
  assert.equal(verifyPasscodeFormat('123456789'), false);
});

test('formatBytes formats sizes cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1.00 KB');
  assert.equal(formatBytes(15 * 1024), '15.0 KB');
  assert.equal(formatBytes(2.5 * 1024 * 1024), '2.50 MB');
});

test('splitBytesIntoChunks and joinBase64Chunks round-trip arbitrary binary payloads', () => {
  const raw = new Uint8Array(12345);
  for (let i = 0; i < raw.length; i++) {
    raw[i] = (i * 31 + 7) & 0xff;
  }
  const chunks = splitBytesIntoChunks(raw, 4096);
  assert.equal(chunks.length, 4);
  const restored = joinBase64Chunks(chunks);
  assert.deepEqual(restored, raw);

  // 0-byte edge case
  const emptyChunks = splitBytesIntoChunks(new Uint8Array(0));
  assert.equal(emptyChunks.length, 1);
  assert.equal(joinBase64Chunks(emptyChunks).length, 0);
});

test('validateUploadFile enforces 5MB cap and blueprint bounds', () => {
  assert.deepEqual(validateUploadFile({ name: 'notes.md', size: 1024, type: 'text/markdown' }), { ok: true });
  assert.deepEqual(validateUploadFile({ name: 'empty.txt', size: 0, type: 'text/plain' }), { ok: true });
  const tooBig = validateUploadFile({ name: 'huge.zip', size: MAX_FILE_SIZE_BYTES + 1, type: 'application/zip' });
  assert.equal(tooBig.ok, false);
});

test('generateSafeId produces blueprint-compliant IDs', () => {
  const id = generateSafeId('file');
  assert.ok(id.length <= BLUEPRINT_LIMITS.ID_MAX_LENGTH);
  assert.match(id, BLUEPRINT_LIMITS.ID_PATTERN);
});

test('sanitizeFolderName strips slashes and enforces max length', () => {
  assert.equal(sanitizeFolderName('  Invoices / 2026  '), 'Invoices  2026');
  assert.equal(sanitizeFolderName('a'.repeat(120)).length, BLUEPRINT_LIMITS.FOLDER_NAME_MAX_LENGTH);
});

test('getFileTypeGroup categorizes extensions and MIME types accurately', () => {
  assert.equal(getFileTypeGroup('image/png', 'photo.png'), 'images');
  assert.equal(getFileTypeGroup('application/pdf', 'contract.pdf'), 'documents');
  assert.equal(getFileTypeGroup('video/mp4', 'clip.mp4'), 'media');
  assert.equal(getFileTypeGroup('application/zip', 'bundle.zip'), 'archives');
  assert.equal(getFileTypeGroup('application/octet-stream', 'raw.bin'), 'other');
});

test('buildBreadcrumbs constructs nested folder path without cycles', () => {
  const folders: VaultFolder[] = [
    { id: 'f1', ownerId: 'u1', name: 'Work', parentId: 'root', createdAt: 1, updatedAt: 1 },
    { id: 'f2', ownerId: 'u1', name: 'Receipts', parentId: 'f1', createdAt: 2, updatedAt: 2 },
  ];
  assert.deepEqual(buildBreadcrumbs(folders, 'root'), [{ id: 'root', name: 'All Files' }]);
  assert.deepEqual(buildBreadcrumbs(folders, 'f2'), [
    { id: 'root', name: 'All Files' },
    { id: 'f1', name: 'Work' },
    { id: 'f2', name: 'Receipts' },
  ]);
});

test('filterFolders and filterAndSortFiles handle folder scoping, categories, search, and sorting', () => {
  const folders: VaultFolder[] = [
    { id: 'f1', ownerId: 'u1', name: 'Beta', parentId: 'root', createdAt: 1, updatedAt: 1 },
    { id: 'f2', ownerId: 'u1', name: 'Alpha', parentId: 'root', createdAt: 1, updatedAt: 1 },
    { id: 'f3', ownerId: 'u1', name: 'Nested', parentId: 'f1', createdAt: 1, updatedAt: 1 },
  ];
  assert.deepEqual(
    filterFolders(folders, 'root', '', 'all').map((f) => f.name),
    ['Alpha', 'Beta']
  );
  assert.deepEqual(
    filterFolders(folders, 'root', 'nest', 'all').map((f) => f.name),
    ['Nested']
  );

  const files: VaultFile[] = [
    { id: '1', ownerId: 'u1', name: 'b.png', mimeType: 'image/png', size: 200, folderId: 'root', starred: true, chunkCount: 1, createdAt: 10, updatedAt: 10 },
    { id: '2', ownerId: 'u1', name: 'a.txt', mimeType: 'text/plain', size: 500, folderId: 'root', starred: false, chunkCount: 1, createdAt: 20, updatedAt: 20 },
    { id: '3', ownerId: 'u1', name: 'c.pdf', mimeType: 'application/pdf', size: 100, folderId: 'f1', starred: true, chunkCount: 1, createdAt: 30, updatedAt: 30 },
  ];

  assert.deepEqual(
    filterAndSortFiles(files, {
      folderId: 'root',
      category: 'all',
      searchQuery: '',
      sortField: 'name',
      sortDirection: 'asc',
    }).map((f) => f.name),
    ['a.txt', 'b.png']
  );

  assert.deepEqual(
    filterAndSortFiles(files, {
      folderId: 'root',
      category: 'starred',
      searchQuery: '',
      sortField: 'size',
      sortDirection: 'desc',
    }).map((f) => f.name),
    ['b.png', 'c.pdf']
  );

  assert.deepEqual(calculateStorageSummary(files), {
    totalBytes: 800,
    fileCount: 3,
    starredCount: 2,
  });

  const breakdown = calculateUsageBreakdown(files);
  assert.equal(breakdown.totalBytes, 800);
  assert.equal(breakdown.totalCount, 3);
  assert.equal(breakdown.items.length, 2);
  assert.equal(breakdown.items[0].group, 'documents');
  assert.equal(breakdown.items[0].bytes, 600);
  assert.equal(breakdown.items[0].percent, 75);
  assert.equal(breakdown.items[1].group, 'images');
  assert.equal(breakdown.items[1].bytes, 200);
  assert.equal(breakdown.items[1].percent, 25);
});
