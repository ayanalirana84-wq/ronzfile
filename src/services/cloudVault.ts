import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, PRIMARY_VAULT_ID, db, handleFirestoreError } from '../firebase';
import type { VaultFile, VaultFolder } from '../types/files';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_PASSCODE,
  generateSafeId,
  hashPasscode,
  joinBase64Chunks,
  sanitizeFileName,
  sanitizeFolderName,
  splitBytesIntoChunks,
  validateUploadFile,
} from '../utils/fileUtils';

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

export async function ensureLiveVault(): Promise<{
  passcodeHash: string;
  passcodeLength: number;
}> {
  const path = `vaults/${PRIMARY_VAULT_ID}`;
  const ref = doc(db, 'vaults', PRIMARY_VAULT_ID);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      if (typeof data.passcodeHash === 'string' && /^[a-f0-9]{64}$/.test(data.passcodeHash)) {
        const len =
          typeof data.passcodeLength === 'number' &&
          data.passcodeLength >= 4 &&
          data.passcodeLength <= 8
            ? data.passcodeLength
            : 4;
        return { passcodeHash: data.passcodeHash, passcodeLength: len };
      }
    }
    const defaultHash = await hashPasscode(DEFAULT_PASSCODE);
    await setDoc(ref, {
      vaultId: PRIMARY_VAULT_ID,
      passcodeHash: defaultHash,
      passcodeLength: DEFAULT_PASSCODE.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Seed initial welcome note only when creating the vault for the very first time
    const welcomeText = `RonzFile — Live Cloud Vault\n\nWelcome to RonzFile.\n- Unlock anytime from any device with your passcode.\n- Upload files or drag & drop to sync live across PC and mobile.\n- Change your passcode anytime in Vault Settings.\n`;
    const welcomeBytes = new TextEncoder().encode(welcomeText);
    await uploadCloudFile(
      { name: 'Welcome to RonzFile.txt', mimeType: 'text/plain', size: welcomeBytes.byteLength },
      welcomeBytes,
      'root'
    );

    return { passcodeHash: defaultHash, passcodeLength: DEFAULT_PASSCODE.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeVaultPasscode(
  onData: (config: { passcodeHash: string; passcodeLength: number }) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `vaults/${PRIMARY_VAULT_ID}`;
  return onSnapshot(
    doc(db, 'vaults', PRIMARY_VAULT_ID),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const hash = data.passcodeHash;
        if (typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash)) {
          const len =
            typeof data.passcodeLength === 'number' &&
            data.passcodeLength >= 4 &&
            data.passcodeLength <= 8
              ? data.passcodeLength
              : 4;
          onData({ passcodeHash: hash, passcodeLength: len });
        }
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateCloudPasscodeHash(
  newPasscodeHash: string,
  passcodeLength: number
): Promise<void> {
  const path = `vaults/${PRIMARY_VAULT_ID}`;
  const safeLen = Math.min(8, Math.max(4, Math.round(passcodeLength)));
  try {
    await updateDoc(doc(db, 'vaults', PRIMARY_VAULT_ID), {
      passcodeHash: newPasscodeHash,
      passcodeLength: safeLen,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeCloudFolders(
  onData: (folders: VaultFolder[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `vaults/${PRIMARY_VAULT_ID}/folders`;
  const q = query(
    collection(db, 'vaults', PRIMARY_VAULT_ID, 'folders'),
    where('vaultId', '==', PRIMARY_VAULT_ID)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: VaultFolder[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: PRIMARY_VAULT_ID,
          name: String(data.name ?? 'Untitled'),
          parentId: String(data.parentId ?? 'root'),
          createdAt: toMillis(data.createdAt),
          updatedAt: toMillis(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeCloudFiles(
  onData: (files: VaultFile[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `vaults/${PRIMARY_VAULT_ID}/files`;
  const q = query(
    collection(db, 'vaults', PRIMARY_VAULT_ID, 'files'),
    where('vaultId', '==', PRIMARY_VAULT_ID)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: VaultFile[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: PRIMARY_VAULT_ID,
          name: String(data.name ?? 'untitled'),
          mimeType: String(data.mimeType ?? 'application/octet-stream'),
          size: Number(data.size ?? 0),
          folderId: String(data.folderId ?? 'root'),
          starred: Boolean(data.starred),
          chunkCount: Number(data.chunkCount ?? 1),
          createdAt: toMillis(data.createdAt),
          updatedAt: toMillis(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCloudFolder(name: string, parentId: string): Promise<VaultFolder> {
  const cleanName = sanitizeFolderName(name);
  if (!cleanName) {
    throw new Error('Folder name cannot be empty.');
  }
  const folderId = generateSafeId('fld');
  const path = `vaults/${PRIMARY_VAULT_ID}/folders/${folderId}`;
  const safeParentId = BLUEPRINT_LIMITS.ID_PATTERN.test(parentId) ? parentId : 'root';
  try {
    await setDoc(doc(db, 'vaults', PRIMARY_VAULT_ID, 'folders', folderId), {
      vaultId: PRIMARY_VAULT_ID,
      name: cleanName,
      parentId: safeParentId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: folderId,
      ownerId: PRIMARY_VAULT_ID,
      name: cleanName,
      parentId: safeParentId,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameCloudFolder(folderId: string, newName: string): Promise<void> {
  const cleanName = sanitizeFolderName(newName);
  if (!cleanName) throw new Error('Folder name cannot be empty.');
  const path = `vaults/${PRIMARY_VAULT_ID}/folders/${folderId}`;
  try {
    await updateDoc(doc(db, 'vaults', PRIMARY_VAULT_ID, 'folders', folderId), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudFolder(folderId: string): Promise<void> {
  const path = `vaults/${PRIMARY_VAULT_ID}/folders/${folderId}`;
  try {
    await deleteDoc(doc(db, 'vaults', PRIMARY_VAULT_ID, 'folders', folderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function uploadCloudFile(
  fileMeta: { name: string; mimeType: string; size: number },
  bytes: Uint8Array,
  folderId: string
): Promise<VaultFile> {
  const check = validateUploadFile({
    name: fileMeta.name,
    size: fileMeta.size,
    type: fileMeta.mimeType,
  });
  if (!check.ok) {
    throw new Error(check.error);
  }

  const cleanName = sanitizeFileName(fileMeta.name);
  const safeMime = (fileMeta.mimeType || 'application/octet-stream').slice(
    0,
    BLUEPRINT_LIMITS.MIME_TYPE_MAX_LENGTH
  );
  const safeFolderId = BLUEPRINT_LIMITS.ID_PATTERN.test(folderId) ? folderId : 'root';
  const chunks = splitBytesIntoChunks(bytes);
  if (chunks.length > BLUEPRINT_LIMITS.MAX_CHUNKS) {
    throw new Error('File exceeds maximum chunk count.');
  }

  const fileId = generateSafeId('file');
  const filePath = `vaults/${PRIMARY_VAULT_ID}/files/${fileId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId), {
      vaultId: PRIMARY_VAULT_ID,
      name: cleanName,
      mimeType: safeMime,
      size: bytes.byteLength,
      folderId: safeFolderId,
      starred: false,
      chunkCount: chunks.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (let i = 0; i < chunks.length; i++) {
      const chunkId = `chunk_${i}`;
      batch.set(doc(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId, 'chunks', chunkId), {
        vaultId: PRIMARY_VAULT_ID,
        fileId,
        index: i,
        data: chunks[i],
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const now = Date.now();
    return {
      id: fileId,
      ownerId: PRIMARY_VAULT_ID,
      name: cleanName,
      mimeType: safeMime,
      size: bytes.byteLength,
      folderId: safeFolderId,
      starred: false,
      chunkCount: chunks.length,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, filePath);
  }
}

export async function downloadCloudFileBytes(fileId: string): Promise<Uint8Array> {
  const path = `vaults/${PRIMARY_VAULT_ID}/files/${fileId}/chunks`;
  try {
    const q = query(
      collection(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId, 'chunks'),
      where('vaultId', '==', PRIMARY_VAULT_ID),
      where('fileId', '==', fileId)
    );
    const snap = await getDocs(q);
    const sorted = snap.docs
      .map((d) => ({
        index: Number(d.data().index ?? 0),
        data: String(d.data().data ?? ''),
      }))
      .sort((a, b) => a.index - b.index);
    return joinBase64Chunks(sorted.map((c) => c.data));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function renameCloudFile(fileId: string, newName: string): Promise<void> {
  const cleanName = sanitizeFileName(newName);
  const path = `vaults/${PRIMARY_VAULT_ID}/files/${fileId}`;
  try {
    await updateDoc(doc(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleStarCloudFile(fileId: string, starred: boolean): Promise<void> {
  const path = `vaults/${PRIMARY_VAULT_ID}/files/${fileId}`;
  try {
    await updateDoc(doc(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId), {
      starred,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moveCloudFile(fileId: string, folderId: string): Promise<void> {
  const safeFolderId = BLUEPRINT_LIMITS.ID_PATTERN.test(folderId) ? folderId : 'root';
  const path = `vaults/${PRIMARY_VAULT_ID}/files/${fileId}`;
  try {
    await updateDoc(doc(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId), {
      folderId: safeFolderId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudFile(fileId: string): Promise<void> {
  const chunksPath = `vaults/${PRIMARY_VAULT_ID}/files/${fileId}/chunks`;
  const filePath = `vaults/${PRIMARY_VAULT_ID}/files/${fileId}`;
  try {
    const q = query(
      collection(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId, 'chunks'),
      where('vaultId', '==', PRIMARY_VAULT_ID),
      where('fileId', '==', fileId)
    );
    const snap = await getDocs(q);
    for (const chunkDoc of snap.docs) {
      await deleteDoc(chunkDoc.ref);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, chunksPath);
  }

  try {
    await deleteDoc(doc(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, filePath);
  }
}

const BATCH_LIMIT = 450;

export async function bulkMoveCloudFiles(fileIds: string[], folderId: string): Promise<void> {
  if (fileIds.length === 0) return;
  const safeFolderId = BLUEPRINT_LIMITS.ID_PATTERN.test(folderId) ? folderId : 'root';
  const path = `vaults/${PRIMARY_VAULT_ID}/files`;
  try {
    for (let i = 0; i < fileIds.length; i += BATCH_LIMIT) {
      const slice = fileIds.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);
      for (const fileId of slice) {
        batch.update(doc(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId), {
          folderId: safeFolderId,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkDeleteCloudFiles(fileIds: string[]): Promise<void> {
  if (fileIds.length === 0) return;
  const path = `vaults/${PRIMARY_VAULT_ID}/files`;
  try {
    const chunkSnaps = await Promise.all(
      fileIds.map((fileId) =>
        getDocs(
          query(
            collection(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileId, 'chunks'),
            where('vaultId', '==', PRIMARY_VAULT_ID),
            where('fileId', '==', fileId)
          )
        )
      )
    );

    const refsToDelete = [];
    for (let i = 0; i < fileIds.length; i++) {
      for (const chunkDoc of chunkSnaps[i].docs) {
        refsToDelete.push(chunkDoc.ref);
      }
      refsToDelete.push(doc(db, 'vaults', PRIMARY_VAULT_ID, 'files', fileIds[i]));
    }

    for (let i = 0; i < refsToDelete.length; i += BATCH_LIMIT) {
      const slice = refsToDelete.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);
      for (const ref of slice) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
