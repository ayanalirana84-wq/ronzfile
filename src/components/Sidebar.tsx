import {
  Archive,
  Cloud,
  FileText,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  Music,
  Star,
  Upload,
} from 'lucide-react';
import type { FileCategory } from '../types/files';
import { formatBytes } from '../utils/fileUtils';

interface SidebarProps {
  activeCategory: FileCategory;
  onSelectCategory: (cat: FileCategory) => void;
  onTriggerUpload: () => void;
  onOpenNewFolder: () => void;
  fileCount: number;
  starredCount: number;
  totalBytes: number;
}

const NAV_ITEMS: { id: FileCategory; label: string; icon: typeof FolderOpen }[] = [
  { id: 'all', label: 'All Files', icon: FolderOpen },
  { id: 'starred', label: 'Starred', icon: Star },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'images', label: 'Images', icon: ImageIcon },
  { id: 'media', label: 'Audio & Video', icon: Music },
  { id: 'archives', label: 'Archives', icon: Archive },
];

export function Sidebar({
  activeCategory,
  onSelectCategory,
  onTriggerUpload,
  onOpenNewFolder,
  fileCount,
  starredCount,
  totalBytes,
}: SidebarProps) {
  return (
    <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-slate-800 dark:lg:bg-slate-900">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5 dark:border-slate-800">
        <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
          RonzFile
        </span>
      </div>

      <div className="p-4 space-y-2">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap"
        >
          <Upload className="h-4 w-4" />
          Upload File
        </button>
        <button
          type="button"
          onClick={onOpenNewFolder}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <FolderPlus className="h-4 w-4" />
          New Folder
        </button>
      </div>

      <nav aria-label="File Categories" className="flex-1 space-y-1 px-3 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeCategory === item.id;
          const count =
            item.id === 'all' ? fileCount : item.id === 'starred' ? starredCount : null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectCategory(item.id)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {count !== null ? (
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-3 dark:border-slate-800">
        <div>
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>Vault Usage</span>
            <span className="font-mono-tabular font-medium text-slate-900 dark:text-slate-200">
              {formatBytes(totalBytes)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono-tabular dark:text-slate-400">
            {fileCount} {fileCount === 1 ? 'file' : 'files'} stored
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <Cloud className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Live Cloud Sync</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Files stay privately in RonzFile and sync live across any device via passcode.
          </p>
        </div>
      </div>
    </aside>
  );
}
