export type FileCategory = 'all' | 'starred' | 'documents' | 'images' | 'media' | 'archives';

export type FileTypeGroup = 'documents' | 'images' | 'media' | 'archives' | 'other';

export type SortField = 'updatedAt' | 'name' | 'size';
export type SortDirection = 'asc' | 'desc';
export type ViewMode = 'list' | 'grid';
export type StorageMode = 'cloud' | 'local';

export interface VaultFolder {
  id: string;
  ownerId: string;
  name: string;
  parentId: string;
  createdAt: number;
  updatedAt: number;
}

export interface VaultFile {
  id: string;
  ownerId: string;
  name: string;
  mimeType: string;
  size: number;
  folderId: string;
  starred: boolean;
  chunkCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface BreadcrumbItem {
  id: string;
  name: string;
}
