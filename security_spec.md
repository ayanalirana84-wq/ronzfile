# RonzFile Firestore Security Specification

## 1. Data Invariants
1. **Vault Scoping**: All documents reside strictly under `/vaults/ronzfile_primary` (`vaultId == 'ronzfile_primary'`); collection listing on `/vaults` is disabled (`allow list: if false`).
2. **Immutable Identity & Timestamps**: `vaultId` and `createdAt` can never be mutated after creation; `createdAt` must equal `request.time` on create, and `updatedAt` must equal `request.time` on update.
3. **Volumetric & Schema Bounds**: Every string enforces `.size()` bounds (`name <= 80` for folders, `name <= 180` for files, `passcodeHash == 64`, `data <= 750000`), `size` is bounded to `0..5242880` bytes (5 MB), `chunkCount` is bounded to `1..12`, and shadow keys are rejected via `keys().hasAll(...)` and `keys().hasOnly(...)`.
4. **Relational Integrity**: Folders and files require an existing parent vault (`exists(/databases/$(database)/documents/vaults/$(vaultId))`), and `FileChunk` writes require an existing parent file document.

## 2. Dirty Dozen Adversarial Payloads
1. Listing `/vaults` -> `PERMISSION_DENIED`.
2. Creating a vault with `vaultId !== 'ronzfile_primary'` -> `PERMISSION_DENIED`.
3. Shadow field injection on file create (`extraField: "x"`) -> `PERMISSION_DENIED`.
4. Timestamp tampering on create (`createdAt` backdated instead of `request.time`) -> `PERMISSION_DENIED`.
5. Vault ID mutation on update (changing `vaultId` or `createdAt`) -> `PERMISSION_DENIED`.
6. Oversized file metadata (`size: 99999999` > 5242880) -> `PERMISSION_DENIED`.
7. Oversized chunk payload (`data.size() > 750000`) -> `PERMISSION_DENIED`.
8. ID poisoning (`folderId` or `fileId` > 128 chars or containing invalid symbols) -> `PERMISSION_DENIED`.
9. Orphaned chunk write without an existing parent file document -> `PERMISSION_DENIED`.
10. Invalid `passcodeHash` update (non-64-char hex string) -> `PERMISSION_DENIED`.
11. Modifying immutable file fields (`size`, `mimeType`, `chunkCount`) on update -> `PERMISSION_DENIED`.
12. Creating a folder/file under a nonexistent vault ID -> `PERMISSION_DENIED`.
