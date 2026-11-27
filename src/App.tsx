import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FileBrowser } from './components/FileBrowser';
import { FilePreviewModal } from './components/FilePreviewModal';
import { FileToolbar } from './components/FileToolbar';
import { NewFolderModal } from './components/NewFolderModal';
import { PasscodeLockScreen } from './components/PasscodeLockScreen';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { UsageChart } from './components/UsageChart';
import {
  bulkDeleteCloudFiles,
  bulkMoveCloudFiles,
  createCloudFolder,
  deleteCloudFile,
  deleteCloudFolder,
  downloadCloudFileBytes,
  ensureLiveVault,
  moveCloudFile,
  renameCloudFile,
  subscribeCloudFiles,
  subscribeCloudFolders,
  subscribeVaultPasscode,
  toggleStarCloudFile,
  updateCloudPasscodeHash,
  uploadCloudFile,
} from './services/cloudVault';
import type {
  FileCategory,
  SortDirection,
  SortField,
  VaultFile,
  VaultFolder,
  ViewMode,
} from './types/files';
import {
  DEFAULT_PASSCODE,
  buildBreadcrumbs,
  calculateStorageSummary,
  filterAndSortFiles,
  filterFolders,
  hashPasscode,
  validateUploadFile,
} from './utils/fileUtils';

interface ToastBanner {
  id: number;
  kind: 'info' | 'error';
  text: string;
}

function RonzFileApp() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ronzfile_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
      window.localStorage.setItem('ronzfile_theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
      window.localStorage.setItem('ronzfile_theme', 'light');
    }
  }, [darkMode]);

  const [unlocked, setUnlocked] = useState<boolean>(autostart);
  const [passcodeLength, setPasscodeLength] = useState<number>(() => {
    if (typeof window === 'undefined') return 4;
    const saved = Number(window.localStorage.getItem('ronzfile_pin_len') || '4');
    return Number.isFinite(saved) && saved >= 4 && saved <= 8 ? saved : 4;
  });

  const [expectedPasscodeHash, setExpectedPasscodeHash] = useState<string>('');
  const [folders, setFolders] = useState<VaultFolder[]>([]);
  const [files, setFiles] = useState<VaultFile[]>([]);
  const [loadingVault, setLoadingVault] = useState(true);

  const [currentFolderId, setCurrentFolderId] = useState<string>('root');
  const [activeCategory, setActiveCategory] = useState<FileCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('updatedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  const [previewFile, setPreviewFile] = useState<VaultFile | null>(null);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(() => new Set());
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((text: string, kind: 'info' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, kind, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4200);
  }, []);

  // Boot live cloud passcode hash + length and keep them synced across devices
  useEffect(() => {
    let active = true;
    void hashPasscode(DEFAULT_PASSCODE).then((fallbackHash) => {
      if (active) {
        setExpectedPasscodeHash((curr) => curr || fallbackHash);
      }
    });

    const applyPasscodeConfig = (config: { passcodeHash: string; passcodeLength: number }) => {
      if (!active) return;
      setExpectedPasscodeHash(config.passcodeHash);
      setPasscodeLength(config.passcodeLength);
      window.localStorage.setItem('ronzfile_pin_len', String(config.passcodeLength));
    };

    void ensureLiveVault()
      .then((res) => {
        applyPasscodeConfig(res);
      })
      .catch((err) => {
        if (active) {
          showToast(err instanceof Error ? err.message : 'Unable to reach live vault.', 'error');
        }
      });

    const unsubPasscode = subscribeVaultPasscode(
      (config) => {
        applyPasscodeConfig(config);
      },
      (err) => {
        if (active) showToast(err.message, 'error');
      }
    );

    return () => {
      active = false;
      unsubPasscode();
    };
  }, [showToast]);

  // Subscribe live to folders and files once passcode is verified
  useEffect(() => {
    if (!unlocked) return;

    let active = true;
    setLoadingVault(true);

    const unsubFolders = subscribeCloudFolders(
      (items) => {
        if (active) setFolders(items);
      },
      (err) => {
        if (active) showToast(err.message, 'error');
      }
    );

    const unsubFiles = subscribeCloudFiles(
      (items) => {
        if (active) {
          setFiles(items);
          setLoadingVault(false);
        }
      },
      (err) => {
        if (active) {
          showToast(err.message, 'error');
          setLoadingVault(false);
        }
      }
    );

    return () => {
      active = false;
      unsubFolders();
      unsubFiles();
    };
  }, [showToast, unlocked]);

  const breadcrumbs = useMemo(
    () => buildBreadcrumbs(folders, currentFolderId),
    [folders, currentFolderId]
  );

  const visibleFolders = useMemo(
    () => filterFolders(folders, currentFolderId, searchQuery, activeCategory),
    [activeCategory, currentFolderId, folders, searchQuery]
  );

  const visibleFiles = useMemo(
    () =>
      filterAndSortFiles(files, {
        folderId: currentFolderId,
        category: activeCategory,
        searchQuery,
        sortField,
        sortDirection,
      }),
    [activeCategory, currentFolderId, files, searchQuery, sortDirection, sortField]
  );

  const storageSummary = useMemo(() => calculateStorageSummary(files), [files]);

  // Keep selected file IDs pruned to currently visible files
  useEffect(() => {
    const visibleIds = new Set(visibleFiles.map((f) => f.id));
    setSelectedFileIds((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (visibleIds.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [visibleFiles]);

  const handleToggleSelectFile = useCallback((fileId: string) => {
    setSelectedFileIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) {
        next.delete(fileId);
      } else {
        next.add(fileId);
      }
      return next;
    });
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    setSelectedFileIds((prev) => {
      if (visibleFiles.length === 0) return new Set();
      const allSelected = visibleFiles.every((f) => prev.has(f.id));
      if (allSelected) return new Set();
      return new Set(visibleFiles.map((f) => f.id));
    });
  }, [visibleFiles]);

  const handleClearSelection = useCallback(() => {
    setSelectedFileIds(new Set());
  }, []);

  const handleUploadFilesList = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      setUploadingCount((c) => c + incoming.length);
      let uploaded = 0;
      try {
        for (const file of incoming) {
          const validation = validateUploadFile({
            name: file.name,
            size: file.size,
            type: file.type,
          });
          if (!validation.ok) {
            showToast(validation.error, 'error');
            continue;
          }

          const bytes = new Uint8Array(await file.arrayBuffer());
          await uploadCloudFile(
            {
              name: file.name,
              mimeType: file.type || 'application/octet-stream',
              size: bytes.byteLength,
            },
            bytes,
            currentFolderId
          );
          uploaded += 1;
        }
        if (uploaded > 0) {
          showToast(
            uploaded === 1
              ? 'File saved and synced live.'
              : `${uploaded} files saved and synced live.`
          );
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
      } finally {
        setUploadingCount((c) => Math.max(0, c - incoming.length));
      }
    },
    [currentFolderId, showToast]
  );

  const loadFileBytes = useCallback(
    async (file: VaultFile): Promise<Uint8Array> => downloadCloudFileBytes(file.id),
    []
  );

  const handleDownloadFile = useCallback(
    async (file: VaultFile) => {
      try {
        const bytes = await loadFileBytes(file);
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        const blob = new Blob([copy], { type: file.mimeType || 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Download failed.', 'error');
      }
    },
    [loadFileBytes, showToast]
  );

  const handleCreateFolder = useCallback(
    async (name: string) => {
      await createCloudFolder(name, currentFolderId);
      showToast(`Folder "${name}" created.`);
    },
    [currentFolderId, showToast]
  );

  const handleDeleteFolder = useCallback(
    async (folder: VaultFolder) => {
      try {
        const childFiles = files.filter((f) => f.folderId === folder.id);
        if (childFiles.length > 0) {
          await bulkMoveCloudFiles(
            childFiles.map((f) => f.id),
            folder.parentId
          );
        }
        await deleteCloudFolder(folder.id);
        if (currentFolderId === folder.id) {
          setCurrentFolderId(folder.parentId);
        }
        showToast(`Folder "${folder.name}" deleted.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not delete folder.', 'error');
      }
    },
    [currentFolderId, files, showToast]
  );

  const handleRenameFile = useCallback(
    async (file: VaultFile, newName: string) => {
      try {
        await renameCloudFile(file.id, newName);
        setPreviewFile((curr) => (curr?.id === file.id ? { ...curr, name: newName } : curr));
        showToast('File renamed.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Rename failed.', 'error');
      }
    },
    [showToast]
  );

  const handleToggleStar = useCallback(
    async (file: VaultFile) => {
      const nextStar = !file.starred;
      try {
        await toggleStarCloudFile(file.id, nextStar);
        setPreviewFile((curr) => (curr?.id === file.id ? { ...curr, starred: nextStar } : curr));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update star.', 'error');
      }
    },
    [showToast]
  );

  const handleMoveFolder = useCallback(
    async (file: VaultFile, folderId: string) => {
      try {
        await moveCloudFile(file.id, folderId);
        setPreviewFile((curr) => (curr?.id === file.id ? { ...curr, folderId } : curr));
        showToast('File moved.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Move failed.', 'error');
      }
    },
    [showToast]
  );

  const handleDeleteFile = useCallback(
    async (file: VaultFile) => {
      try {
        await deleteCloudFile(file.id);
        setPreviewFile((curr) => (curr?.id === file.id ? null : curr));
        showToast(`Deleted "${file.name}".`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
      }
    },
    [showToast]
  );

  const handleBulkMoveFiles = useCallback(
    async (fileIds: string[], targetFolderId: string) => {
      try {
        await bulkMoveCloudFiles(fileIds, targetFolderId);
        if (previewFile && fileIds.includes(previewFile.id)) {
          setPreviewFile((curr) => (curr ? { ...curr, folderId: targetFolderId } : curr));
        }
        showToast(
          fileIds.length === 1 ? '1 file moved.' : `${fileIds.length} files moved.`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Bulk move failed.', 'error');
      }
    },
    [previewFile, showToast]
  );

  const handleBulkDeleteFiles = useCallback(
    async (fileIds: string[]) => {
      try {
        await bulkDeleteCloudFiles(fileIds);
        if (previewFile && fileIds.includes(previewFile.id)) {
          setPreviewFile(null);
        }
        showToast(
          fileIds.length === 1 ? 'Deleted 1 file.' : `Deleted ${fileIds.length} files.`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Bulk delete failed.', 'error');
      }
    },
    [previewFile, showToast]
  );

  const handleUpdatePasscode = useCallback(async (newPasscode: string) => {
    const nextHash = await hashPasscode(newPasscode);
    await updateCloudPasscodeHash(nextHash, newPasscode.length);
    setExpectedPasscodeHash(nextHash);
    setPasscodeLength(newPasscode.length);
    window.localStorage.setItem('ronzfile_pin_len', String(newPasscode.length));
  }, []);

  // Global keyboard shortcuts when vault is unlocked and no modal is open
  useEffect(() => {
    if (!unlocked || previewFile || newFolderOpen || settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextEntry =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          (target.tagName === 'INPUT' &&
            !['checkbox', 'radio', 'button', 'submit', 'file'].includes(
              (target as HTMLInputElement).type
            )));

      if (e.key === '/' && !isTextEntry && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && selectedFileIds.size > 0 && !isTextEntry) {
        e.preventDefault();
        setSelectedFileIds(new Set());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [newFolderOpen, previewFile, selectedFileIds.size, settingsOpen, unlocked]);

  if (!unlocked) {
    return (
      <PasscodeLockScreen
        expectedHash={expectedPasscodeHash}
        passcodeLength={passcodeLength}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onUnlock={() => setUnlocked(true)}
      />
    );
  }

  return (
    <div
      className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragActive) setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          void handleUploadFilesList(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        aria-label="Upload files input"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleUploadFilesList(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <Sidebar
        activeCategory={activeCategory}
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          setCurrentFolderId('root');
        }}
        onTriggerUpload={() => fileInputRef.current?.click()}
        onOpenNewFolder={() => setNewFolderOpen(true)}
        fileCount={storageSummary.fileCount}
        starredCount={storageSummary.starredCount}
        totalBytes={storageSummary.totalBytes}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <FileToolbar
          breadcrumbs={breadcrumbs}
          onNavigateFolder={(id) => {
            setActiveCategory('all');
            setCurrentFolderId(id);
          }}
          activeCategory={activeCategory}
          onSelectCategory={(cat) => {
            setActiveCategory(cat);
            setCurrentFolderId('root');
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          sortField={sortField}
          sortDirection={sortDirection}
          onSortChange={(field, dir) => {
            setSortField(field);
            setSortDirection(dir);
          }}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onOpenSettings={() => setSettingsOpen(true)}
          onLockVault={() => {
            setPreviewFile(null);
            setSettingsOpen(false);
            setNewFolderOpen(false);
            setUnlocked(false);
          }}
          onTriggerUpload={() => fileInputRef.current?.click()}
          onOpenNewFolder={() => setNewFolderOpen(true)}
          searchInputRef={searchInputRef}
        />

        <main className="relative flex-1 p-4 sm:p-6">
          <div className="w-full space-y-4">
            {uploadingCount > 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-medium text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300">
                <Upload className="h-4 w-4 animate-bounce" />
                <span>
                  Uploading {uploadingCount} {uploadingCount === 1 ? 'file' : 'files'}...
                </span>
              </div>
            ) : null}

            {!loadingVault ? (
              <UsageChart
                files={files}
                activeCategory={activeCategory}
                onSelectCategory={(cat) => {
                  setActiveCategory(cat);
                  setCurrentFolderId('root');
                }}
              />
            ) : null}

            <FileBrowser
              folders={visibleFolders}
              allFolders={folders}
              files={visibleFiles}
              viewMode={viewMode}
              loading={loadingVault}
              searchQuery={searchQuery}
              selectedFileIds={selectedFileIds}
              onToggleSelectFile={handleToggleSelectFile}
              onToggleSelectAll={handleToggleSelectAll}
              onClearSelection={handleClearSelection}
              onBulkMoveFiles={handleBulkMoveFiles}
              onBulkDeleteFiles={handleBulkDeleteFiles}
              onClearSearch={() => setSearchQuery('')}
              onOpenFolder={(folderId) => {
                setActiveCategory('all');
                setSearchQuery('');
                setCurrentFolderId(folderId);
              }}
              onDeleteFolder={(folder) => void handleDeleteFolder(folder)}
              onPreviewFile={(file) => setPreviewFile(file)}
              onDownloadFile={(file) => void handleDownloadFile(file)}
              onToggleStar={(file) => void handleToggleStar(file)}
              onDeleteFile={(file) => void handleDeleteFile(file)}
              onTriggerUpload={() => fileInputRef.current?.click()}
            />
          </div>

          {dragActive ? (
            <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-blue-600/10 backdrop-blur-[1px]">
              <div className="rounded-2xl border-2 border-dashed border-blue-600 bg-white px-8 py-6 text-center shadow-lg dark:bg-slate-900">
                <Upload className="mx-auto h-7 w-7 text-blue-600 dark:text-blue-400" />
                <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Drop files to upload to RonzFile
                </p>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      <FilePreviewModal
        file={previewFile}
        folders={folders}
        loadFileBytes={loadFileBytes}
        onClose={() => setPreviewFile(null)}
        onDownload={(f) => void handleDownloadFile(f)}
        onRename={handleRenameFile}
        onToggleStar={handleToggleStar}
        onMoveFolder={handleMoveFolder}
        onDelete={handleDeleteFile}
      />

      <NewFolderModal
        open={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        onCreate={handleCreateFolder}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        expectedPasscodeHash={expectedPasscodeHash}
        onUpdatePasscode={handleUpdatePasscode}
      />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 z-50 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-sm ${
            selectedFileIds.size > 0 ? 'bottom-24' : 'bottom-4'
          } ${
            toast.kind === 'error'
              ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300'
              : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
          }`}
        >
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RonzFileApp />
    </ErrorBoundary>
  );
}
