import type { RefObject } from 'react';
import {
  ArrowDownAZ,
  ChevronRight,
  FolderPlus,
  LayoutGrid,
  List,
  Lock,
  Moon,
  Search,
  Settings,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type {
  BreadcrumbItem,
  FileCategory,
  SortDirection,
  SortField,
  ViewMode,
} from '../types/files';

interface FileToolbarProps {
  breadcrumbs: BreadcrumbItem[];
  onNavigateFolder: (folderId: string) => void;
  activeCategory: FileCategory;
  onSelectCategory: (category: FileCategory) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortChange: (field: SortField, direction: SortDirection) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenSettings: () => void;
  onLockVault: () => void;
  onTriggerUpload: () => void;
  onOpenNewFolder: () => void;
  searchInputRef?: RefObject<HTMLInputElement | null>;
}

const MOBILE_CATEGORIES: { id: FileCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'starred', label: 'Starred' },
  { id: 'documents', label: 'Docs' },
  { id: 'images', label: 'Images' },
  { id: 'media', label: 'Media' },
  { id: 'archives', label: 'Archives' },
];

export function FileToolbar({
  breadcrumbs,
  onNavigateFolder,
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  sortField,
  sortDirection,
  onSortChange,
  darkMode,
  onToggleDarkMode,
  onOpenSettings,
  onLockVault,
  onTriggerUpload,
  onOpenNewFolder,
  searchInputRef,
}: FileToolbarProps) {
  const sortValue = `${sortField}:${sortDirection}`;

  return (
    <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <header className="flex h-14 sm:h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 lg:hidden whitespace-nowrap">
            RonzFile
          </span>

          <nav aria-label="Folder breadcrumbs" className="hidden lg:flex min-w-0 items-center gap-1 text-sm">
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <div key={crumb.id} className="flex min-w-0 items-center gap-1">
                  {index > 0 ? (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onNavigateFolder(crumb.id)}
                    className={`truncate rounded-md px-1.5 py-1 text-sm transition-colors whitespace-nowrap ${
                      isLast
                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </div>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Vault settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onLockVault}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Lock</span>
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 px-4 py-2.5 sm:px-6 dark:border-slate-800/80">
        <div className="relative flex-1 min-w-[180px] max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search files and folders... ( / )"
            aria-label="Search files and folders"
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:bg-slate-900"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex items-center">
            <ArrowDownAZ
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <select
              aria-label="Sort files"
              value={sortValue}
              onChange={(e) => {
                const [field, dir] = e.target.value.split(':') as [SortField, SortDirection];
                onSortChange(field, dir);
              }}
              className="h-10 rounded-lg border border-slate-200 bg-white pl-8 pr-7 text-xs sm:text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="updatedAt:desc">Newest first</option>
              <option value="updatedAt:asc">Oldest first</option>
              <option value="name:asc">Name (A–Z)</option>
              <option value="name:desc">Name (Z–A)</option>
              <option value="size:desc">Largest first</option>
              <option value="size:asc">Smallest first</option>
            </select>
          </div>

          <div
            role="group"
            aria-label="View layout"
            className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/60"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile action, breadcrumb & category strip */}
      <div className="flex flex-col gap-2 border-t border-slate-100 px-4 py-2.5 lg:hidden dark:border-slate-800/80">
        {breadcrumbs.length > 1 ? (
          <nav aria-label="Mobile folder breadcrumbs" className="flex items-center gap-1 overflow-x-auto text-xs">
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <div key={crumb.id} className="flex items-center gap-1 shrink-0">
                  {index > 0 ? (
                    <ChevronRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onNavigateFolder(crumb.id)}
                    className={`rounded px-1.5 py-0.5 whitespace-nowrap ${
                      isLast
                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </div>
              );
            })}
          </nav>
        ) : null}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="flex flex-1 h-11 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Upload File
          </button>
          <button
            type="button"
            onClick={onOpenNewFolder}
            className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FolderPlus className="h-4 w-4" />
            Folder
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {MOBILE_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
