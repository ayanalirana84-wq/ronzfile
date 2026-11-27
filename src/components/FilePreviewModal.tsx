import { useEffect, useState } from 'react';
import {
  Check,
  Download,
  File,
  Pencil,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { VaultFile, VaultFolder } from '../types/files';
import {
  formatBytes,
  formatShortDate,
  getFileTypeGroup,
  getTypeBadgeLabel,
  isTextPreviewable,
} from '../utils/fileUtils';

interface FilePreviewModalProps {
  file: VaultFile | null;
  folders: VaultFolder[];
  loadFileBytes: (file: VaultFile) => Promise<Uint8Array>;
  onClose: () => void;
  onDownload: (file: VaultFile) => void;
  onRename: (file: VaultFile, newName: string) => Promise<void>;
  onToggleStar: (file: VaultFile) => Promise<void>;
  onMoveFolder: (file: VaultFile, folderId: string) => Promise<void>;
  onDelete: (file: VaultFile) => Promise<void>;
}

export function FilePreviewModal({
  file,
  folders,
  loadFileBytes,
  onClose,
  onDownload,
  onRename,
  onToggleStar,
  onMoveFolder,
  onDelete,
}: FilePreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    if (!file) return;
    setIsRenaming(false);
    setRenameDraft(file.name);
    setConfirmDelete(false);
    setLoadError(null);
    setTextContent(null);

    let revoked = false;
    let createdUrl: string | null = null;

    const run = async () => {
      setLoading(true);
      try {
        const bytes = await loadFileBytes(file);
        if (revoked) return;
        if (isTextPreviewable(file.mimeType, file.name)) {
          const decoded = new TextDecoder().decode(bytes.slice(0, 200_000));
          setTextContent(decoded);
        } else {
          const safeCopy = new Uint8Array(bytes.byteLength);
          safeCopy.set(bytes);
          const blob = new Blob([safeCopy], {
            type: file.mimeType || 'application/octet-stream',
          });
          createdUrl = URL.createObjectURL(blob);
          setObjectUrl(createdUrl);
        }
      } catch (err) {
        if (!revoked) {
          setLoadError(err instanceof Error ? err.message : 'Unable to preview file.');
        }
      } finally {
        if (!revoked) setLoading(false);
      }
    };

    void run();

    return () => {
      revoked = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
      setObjectUrl(null);
    };
  }, [file, loadFileBytes]);

  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, onClose]);

  if (!file) return null;

  const group = getFileTypeGroup(file.mimeType, file.name);
  const isPdf = file.mimeType.toLowerCase().includes('pdf') || file.name.toLowerCase().endsWith('.pdf');
  const isAudio = file.mimeType.toLowerCase().startsWith('audio/');
  const isVideo = file.mimeType.toLowerCase().startsWith('video/');

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameDraft.trim();
    if (!trimmed || trimmed === file.name) {
      setIsRenaming(false);
      return;
    }
    setActionBusy(true);
    try {
      await onRename(file, trimmed);
      setIsRenaming(false);
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${file.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            {isRenaming ? (
              <form onSubmit={(e) => void handleRenameSubmit(e)} className="flex items-center gap-2">
                <input
                  type="text"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  maxLength={180}
                  aria-label="New file name"
                  autoFocus
                  className="h-9 flex-1 rounded-lg border border-blue-500 bg-white px-2.5 text-sm text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={actionBusy}
                  aria-label="Save file name"
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRenaming(false);
                    setRenameDraft(file.name);
                  }}
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div>
                <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                  {file.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 font-mono-tabular dark:text-slate-400">
                  {getTypeBadgeLabel(file.mimeType, file.name)} · {formatBytes(file.size)} ·{' '}
                  {formatShortDate(file.updatedAt)}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void onToggleStar(file)}
              aria-label={file.starred ? 'Remove from starred' : 'Add to starred'}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 transition-colors dark:border-slate-700 ${
                file.starred
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/30'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Star className={`h-4 w-4 ${file.starred ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setIsRenaming(true)}
              aria-label="Rename file"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDownload(file)}
              aria-label="Download file"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-50 p-4 sm:p-6 dark:bg-slate-950">
          {loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Loading file contents...
            </div>
          ) : loadError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {loadError}
            </div>
          ) : textContent !== null ? (
            <pre className="max-h-[55vh] overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-xs sm:text-sm leading-relaxed text-slate-800 font-mono-tabular whitespace-pre-wrap break-words dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
              {textContent || '(Empty file)'}
            </pre>
          ) : group === 'images' && objectUrl ? (
            <div className="flex justify-center">
              <img
                src={objectUrl}
                alt={file.name}
                referrerPolicy="no-referrer"
                className="max-h-[60vh] rounded-xl border border-slate-200 object-contain dark:border-slate-800"
              />
            </div>
          ) : isPdf && objectUrl ? (
            <iframe
              src={objectUrl}
              title={file.name}
              className="h-[60vh] w-full rounded-xl border border-slate-200 bg-white dark:border-slate-800"
            />
          ) : isAudio && objectUrl ? (
            <div className="flex h-44 flex-col items-center justify-center gap-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <audio controls src={objectUrl} className="w-full max-w-md" />
            </div>
          ) : isVideo && objectUrl ? (
            <div className="flex justify-center">
              <video
                controls
                src={objectUrl}
                className="max-h-[60vh] w-full rounded-xl border border-slate-200 bg-black dark:border-slate-800"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <File className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                Preview not available for this format
              </p>
              <p className="mt-1 text-xs text-slate-500 font-mono-tabular dark:text-slate-400">
                {file.mimeType || 'application/octet-stream'} · {formatBytes(file.size)}
              </p>
              <button
                type="button"
                onClick={() => onDownload(file)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Download File
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <label htmlFor="move-folder-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Folder:
            </label>
            <select
              id="move-folder-select"
              value={file.folderId}
              disabled={actionBusy}
              onChange={(e) => void onMoveFolder(file, e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="root">All Files (Root)</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </div>

          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-red-600 dark:text-red-400">
                Delete permanently?
              </span>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => {
                  setActionBusy(true);
                  void onDelete(file).finally(() => setActionBusy(false));
                }}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete File
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
