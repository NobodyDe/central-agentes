export type FileCategory = "all" | "documents" | "images" | "code" | "other";

export const FILE_CATEGORY_LABELS: Record<FileCategory, string> = {
  all: "Tudo",
  documents: "Documentos",
  images: "Imagens",
  code: "Código",
  other: "Outros",
};

export type ArchiveViewMode = "grid-lg" | "grid-md" | "list";

export type ArchiveScope =
  | { kind: "all" }
  | { kind: "recent" }
  | { kind: "unfoldered" }
  | { kind: "agent"; agentId: string }
  | { kind: "folder"; agentId: string; folderId: string };

export interface ArchiveFolder {
  id: string;
  name: string;
  agentId: string;
  createdAt: string;
}

export interface ArchiveFile {
  id: string;
  name: string;
  extension: string;
  category: Exclude<FileCategory, "all">;
  agentId: string;
  folderId: string | null;
  sizeBytes: number;
  updatedAt: string;
  previewContent?: string;
}

export function isSameScope(a: ArchiveScope, b: ArchiveScope): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "agent" && b.kind === "agent") {
    return a.agentId === b.agentId;
  }
  if (a.kind === "folder" && b.kind === "folder") {
    return a.agentId === b.agentId && a.folderId === b.folderId;
  }
  return true;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
