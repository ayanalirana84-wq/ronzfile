import { useEffect, useState } from 'react';
import {
  Archive,
  Download,
  Eye,
  File,
  FileText,
  Folder,
  FolderInput,
  Image as ImageIcon,
  Music,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { VaultFile, VaultFolder, ViewMode } from '../types/files';
import {
  formatBytes,
  formatShortDate,
  getFileTypeGroup,
  getTypeBadgeLabel,
} from '../utils/fileUtils';

interface FileBrowserProps {
  folders: VaultFolder[];
  allFolders: VaultFolder[];
  files: VaultFile[];
  viewMode: ViewMode;
  loading: boolean;
  searchQuery: string;
  selectedFileIds: Set<string>;
  onToggleSelectFile: (fileId: string) => void;
  onToggleSelectAll: () => void;
  onClearSelection: () => void;
  onBulkMoveFiles: (fileIds: string[], targetFolderId: string) => Promise<void>;
  onBulkDeleteFiles: (fileIds: string[]) => Promise<void>;
  onClearSearch: () => void;
  onOpenFolder: (folderId: string) => void;
  onDeleteFolder: (folder: VaultFolder) => void;
  onPreviewFile: (file: VaultFile) => void;
  onDownloadFile: (file: VaultFile) => void;
  onToggleStar: (file: VaultFile) => void;
  onDeleteFile: (file: VaultFile) => void;
  onTriggerUpload: () => void;
}

function FileTypeIcon({ mimeType, name }: { mimeType: string; name: string }) {
  const group = getFileTypeGroup(mimeType, name);
  if (group === 'images') return <ImageIcon className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />;
  if (group === 'media') return <Music className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />;
  if (group === 'archives') return <Archive className="h-4 w-4 text-slate-600 dark:text-slate-400 shrink-0" />;
  if (group === 'documents') return <FileText className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
  return <File className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />;
}

export function FileBrowser({
  folders,
  allFolders,
  files,
  viewMode,
  loading,
  searchQuery,
  selectedFileIds,
  onToggleSelectFile,
  onToggleSelectAll,
  onClearSelection,
  onBulkMoveFiles,
  onBulkDeleteFiles,
  onClearSearch,
  onOpenFolder,
  onDeleteFolder,
  onPreviewFile,
  onDownloadFile,
  onToggleStar,
  onDeleteFile,
  onTriggerUpload,
}: FileBrowserProps) {
  const [targetFolderId, setTargetFolderId] = useState('root');
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [confirmItemId, setConfirmItemId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const selectedCount = selectedFileIds.size;
  const allVisibleSelected =
    files.length > 0 && files.every((file) => selectedFileIds.has(file.id));

  useEffect(() => {
    if (selectedCount === 0) {
      setConfirmBulkDelete(false);
    }
  }, [selectedCount]);

  const handleBulkMove = async () => {
    if (selectedCount === 0 || bulkBusy) return;
    const ids = Array.from(selectedFileIds);
    onClearSelection();
    await onBulkMoveFiles(ids, targetFolderId);
  };

  const handleBulkDelete = async () => {
    if (selectedCount === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      await onBulkDeleteFiles(Array.from(selectedFileIds));
      setConfirmBulkDelete(false);
      onClearSelection();
    } finally {
      setBulkBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-2" aria-label="Loading files">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-11 animate-pulse rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          />
        ))}
      </div>
    );
  }

  const isEmpty = folders.length === 0 && files.length === 0;
  if (isEmpty) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <Upload className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
          {searchQuery ? 'No matching files found' : 'This folder is empty'}
        </h2>
        <p className="mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          {searchQuery
            ? `No files or folders matched "${searchQuery}". Try another keyword.`
            : 'Upload documents, images, media, or archives (up to 5 MB per file) or drag them anywhere here.'}
        </p>
        {searchQuery ? (
          <button
            type="button"
            onClick={onClearSearch}
            className="mt-5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Clear search
          </button>
        ) : (
          <button
            type="button"
            onClick={onTriggerUpload}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <Upload className="h-4 w-4" />
            Upload File
          </button>
        )}
      </div>
    );
  }

  const floatingToolbar =
    selectedCount > 0 ? (
      <div
        role="region"
        aria-label="Bulk file actions"
        className="fixed bottom-4 left-1/2 z-40 w-[calc(100vw-1.5rem)] max-w-2xl -translate-x-1/2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-lg dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-semibold text-slate-900 font-mono-tabular dark:text-slate-100 whitespace-nowrap">
              {selectedCount} selected
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Clear selection"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Move selected files to folder"
                value={targetFolderId}
                disabled={bulkBusy}
                onChange={(e) => setTargetFolderId(e.target.value)}
                className="h-9 max-w-[160px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="root">All Files (Root)</option>
                {allFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkMove()}
                aria-label="Move selected files"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <FolderInput className="h-3.5 w-3.5" />
                <span>Move</span>
              </button>
            </div>

            {confirmBulkDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkDelete()}
                  className="inline-flex h-9 items-center rounded-lg bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50 whitespace-nowrap"
                >
                  Confirm Delete ({selectedCount})
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkDelete(false)}
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setConfirmBulkDelete(true)}
                aria-label="Delete selected files"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>
      </div>
    ) : null;

  if (viewMode === 'grid') {
    return (
      <div className={`space-y-6 ${selectedCount > 0 ? 'pb-20' : ''}`}>
        {folders.length > 0 ? (
          <section aria-label="Folders">
            <h2 className="mb-3 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
              Folders ({folders.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {folders.map((folder) => (
                <div
                  key={folder.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  <button
                    type="button"
                    onClick={() => onOpenFolder(folder.id)}
                    aria-label={`Open folder ${folder.name}`}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Folder className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {folder.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Folder · {formatShortDate(folder.updatedAt)}
                      </p>
                    </div>
                  </button>
                  {confirmItemId === folder.id ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmItemId(null);
                          onDeleteFolder(folder);
                        }}
                        aria-label={`Confirm delete folder ${folder.name}`}
                        className="inline-flex h-8 items-center rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white hover:bg-red-700"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmItemId(null)}
                        aria-label={`Cancel delete folder ${folder.name}`}
                        className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmItemId(folder.id)}
                      aria-label={`Delete folder ${folder.name}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {files.length > 0 ? (
          <section aria-label="Files">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                Files ({files.length})
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={onToggleSelectAll}
                  aria-label="Select all files"
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-600"
                />
                <span>Select all</span>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {files.map((file) => {
                const extLabel = getTypeBadgeLabel(file.mimeType, file.name);
                const selected = selectedFileIds.has(file.id);
                return (
                  <article
                    key={file.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                      selected
                        ? 'border-blue-500 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex w-full items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => onToggleSelectFile(file.id)}
                            aria-label={`Select ${file.name}`}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-600"
                          />
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                            <FileTypeIcon mimeType={file.mimeType} name={file.name} />
                          </div>
                        </div>
                        <span className="text-xs font-mono-tabular text-slate-400 dark:text-slate-500">
                          {extLabel}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onPreviewFile(file)}
                        aria-label={`Preview ${file.name}`}
                        className="mt-3 block w-full text-left"
                      >
                        <h3 className="w-full truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {file.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 font-mono-tabular dark:text-slate-400">
                          {formatBytes(file.size)} · {formatShortDate(file.updatedAt)}
                        </p>
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => onToggleStar(file)}
                        aria-label={file.starred ? `Unstar ${file.name}` : `Star ${file.name}`}
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                          file.starred
                            ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                            : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${file.starred ? 'fill-current' : ''}`} />
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewFile(file)}
                          aria-label={`Open ${file.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadFile(file)}
                          aria-label={`Download ${file.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        {confirmItemId === file.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmItemId(null);
                                onDeleteFile(file);
                              }}
                              aria-label={`Confirm delete ${file.name}`}
                              className="inline-flex h-8 items-center rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white hover:bg-red-700"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmItemId(null)}
                              aria-label={`Cancel delete ${file.name}`}
                              className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmItemId(file.id)}
                            aria-label={`Delete ${file.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        {floatingToolbar}
      </div>
    );
  }

  // List view
  return (
    <div className={selectedCount > 0 ? 'pb-20' : ''}>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex sm:grid sm:grid-cols-[28px_1fr_110px_130px_136px] items-center gap-3 border-b border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex w-7 sm:w-auto items-center">
            {files.length > 0 ? (
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={onToggleSelectAll}
                aria-label="Select all files"
                className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-600"
              />
            ) : (
              <span className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <span>Name</span>
          <span className="hidden sm:block text-right">Size</span>
          <span className="hidden sm:block text-right">Modified</span>
          <span className="hidden sm:block text-right">Actions</span>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {folders.map((folder) => (
            <li
              key={folder.id}
              className="flex sm:grid sm:grid-cols-[28px_1fr_110px_130px_136px] items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <span className="hidden sm:block h-4 w-4" aria-hidden="true" />

              <button
                type="button"
                onClick={() => onOpenFolder(folder.id)}
                aria-label={`Open folder ${folder.name}`}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <Folder className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {folder.name}
                  </p>
                  <p className="text-xs text-slate-500 sm:hidden dark:text-slate-400">
                    Folder · {formatShortDate(folder.updatedAt)}
                  </p>
                </div>
              </button>

              <span className="hidden sm:block text-right text-xs font-mono-tabular text-slate-400">
                —
              </span>
              <span className="hidden sm:block text-right text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                {formatShortDate(folder.updatedAt)}
              </span>

              <div className="flex items-center justify-end gap-1 shrink-0">
                {confirmItemId === folder.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmItemId(null);
                        onDeleteFolder(folder);
                      }}
                      aria-label={`Confirm delete folder ${folder.name}`}
                      className="inline-flex h-8 items-center rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white hover:bg-red-700"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmItemId(null)}
                      aria-label={`Cancel delete folder ${folder.name}`}
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmItemId(folder.id)}
                    aria-label={`Delete folder ${folder.name}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </li>
          ))}

          {files.map((file) => {
            const extLabel = getTypeBadgeLabel(file.mimeType, file.name);
            const selected = selectedFileIds.has(file.id);
            return (
              <li
                key={file.id}
                className={`flex sm:grid sm:grid-cols-[28px_1fr_110px_130px_136px] items-center justify-between gap-3 px-4 py-2.5 transition-colors ${
                  selected
                    ? 'bg-blue-50/60 dark:bg-blue-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <label className="flex h-10 w-7 shrink-0 cursor-pointer items-center justify-start">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => onToggleSelectFile(file.id)}
                    aria-label={`Select ${file.name}`}
                    className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-600"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => onPreviewFile(file)}
                  aria-label={`Preview ${file.name}`}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <FileTypeIcon mimeType={file.mimeType} name={file.name} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {file.name}
                    </p>
                    <p className="truncate text-xs text-slate-500 font-mono-tabular whitespace-nowrap sm:hidden dark:text-slate-400">
                      {extLabel} · {formatBytes(file.size)} · {formatShortDate(file.updatedAt)}
                    </p>
                  </div>
                </button>

                <span className="hidden sm:block text-right text-xs font-mono-tabular text-slate-600 dark:text-slate-300">
                  {formatBytes(file.size)}
                </span>
                <span className="hidden sm:block text-right text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                  {formatShortDate(file.updatedAt)}
                </span>

                <div className="flex items-center justify-end gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleStar(file)}
                    aria-label={file.starred ? `Unstar ${file.name}` : `Star ${file.name}`}
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                      file.starred
                        ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                        : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Star className={`h-4 w-4 ${file.starred ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadFile(file)}
                    aria-label={`Download ${file.name}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  {confirmItemId === file.id ? (
                    <div className="flex items-center gap-1 pl-1">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmItemId(null);
                          onDeleteFile(file);
                        }}
                        aria-label={`Confirm delete ${file.name}`}
                        className="inline-flex h-8 items-center rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white hover:bg-red-700"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmItemId(null)}
                        aria-label={`Cancel delete ${file.name}`}
                        className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmItemId(file.id)}
                      aria-label={`Delete ${file.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {floatingToolbar}
    </div>
  );
}
