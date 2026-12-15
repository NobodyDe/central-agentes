import type { Agent } from "@central-agentes/contracts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createInitialArchivesData } from "../mock-archives";
import {
  type ArchiveFile,
  type ArchiveFolder,
  type ArchiveScope,
  type ArchiveViewMode,
  type FileCategory,
  isSameScope,
} from "../types";

export function useArchivesState(agents: Agent[]) {
  const [folders, setFolders] = useState<ArchiveFolder[]>([]);
  const [files, setFiles] = useState<ArchiveFile[]>([]);
  const seededRef = useRef(false);

  const [history, setHistory] = useState<ArchiveScope[]>([{ kind: "all" }]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<FileCategory>("all");
  const [viewMode, setViewMode] = useState<ArchiveViewMode>("grid-md");

  const [favoriteAgentIds, setFavoriteAgentIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [showAllAgents, setShowAllAgents] = useState(false);

  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    if (seededRef.current || agents.length === 0) return;
    seededRef.current = true;
    const initial = createInitialArchivesData(agents);
    setFolders(initial.folders);
    setFiles(initial.files);
  }, [agents]);

  const scope = history[historyIndex] ?? { kind: "all" };
  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < history.length - 1;

  const resetTransientViewState = useCallback(() => {
    setActiveCategory("all");
    setSelectedFileIds(new Set());
    setIsSelectionMode(false);
  }, []);

  const navigateTo = useCallback(
    (nextScope: ArchiveScope) => {
      if (isSameScope(scope, nextScope)) return;
      setHistory((prev) => [...prev.slice(0, historyIndex + 1), nextScope]);
      setHistoryIndex((prev) => prev + 1);
      resetTransientViewState();
    },
    [historyIndex, resetTransientViewState, scope],
  );

  const goBack = useCallback(() => {
    if (!canGoBack) return;
    setHistoryIndex((prev) => prev - 1);
    resetTransientViewState();
  }, [canGoBack, resetTransientViewState]);

  const goForward = useCallback(() => {
    if (!canGoForward) return;
    setHistoryIndex((prev) => prev + 1);
    resetTransientViewState();
  }, [canGoForward, resetTransientViewState]);

  const toggleFavoriteAgent = useCallback((agentId: string) => {
    setFavoriteAgentIds((prev) => {
      const next = new Set(prev);
      if (next.has(agentId)) {
        next.delete(agentId);
      } else {
        next.add(agentId);
      }
      return next;
    });
  }, []);

  const toggleShowAllAgents = useCallback(() => {
    setShowAllAgents((prev) => !prev);
  }, []);

  const createFolder = useCallback((name: string, agentId: string) => {
    const trimmed = name.trim();
    const newFolder: ArchiveFolder = {
      id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      agentId,
      createdAt: new Date().toISOString(),
    };
    setFolders((prev) => [newFolder, ...prev]);
    return newFolder;
  }, []);

  const deleteFolder = useCallback(
    (folderId: string) => {
      const target = folders.find((f) => f.id === folderId);
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      setFiles((prev) =>
        prev.map((file) =>
          file.folderId === folderId ? { ...file, folderId: null } : file,
        ),
      );
      if (scope.kind === "folder" && scope.folderId === folderId && target) {
        navigateTo({ kind: "agent", agentId: target.agentId });
      }
    },
    [folders, navigateTo, scope],
  );

  const toggleSelectionMode = useCallback(() => {
    setIsSelectionMode((prev) => {
      if (prev) {
        setSelectedFileIds(new Set());
      }
      return !prev;
    });
  }, []);

  const toggleSelectFile = useCallback((fileId: string) => {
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

  const clearSelection = useCallback(() => {
    setSelectedFileIds(new Set());
    setIsSelectionMode(false);
  }, []);

  const moveSelectedFiles = useCallback(
    (targetFolderId: string | null) => {
      if (selectedFileIds.size === 0) return;
      const targetFolder = targetFolderId
        ? folders.find((f) => f.id === targetFolderId)
        : null;

      setFiles((prev) =>
        prev.map((file) => {
          if (!selectedFileIds.has(file.id)) return file;
          return {
            ...file,
            folderId: targetFolder ? targetFolder.id : null,
            agentId: targetFolder ? targetFolder.agentId : file.agentId,
          };
        }),
      );
      clearSelection();
    },
    [clearSelection, folders, selectedFileIds],
  );

  const deleteSelectedFiles = useCallback(() => {
    if (selectedFileIds.size === 0) return;
    setFiles((prev) => prev.filter((file) => !selectedFileIds.has(file.id)));
    clearSelection();
  }, [clearSelection, selectedFileIds]);

  const deleteFile = useCallback((fileId: string) => {
    setFiles((prev) => prev.filter((file) => file.id !== fileId));
    setSelectedFileIds((prev) => {
      if (!prev.has(fileId)) return prev;
      const next = new Set(prev);
      next.delete(fileId);
      return next;
    });
  }, []);

  const agentsById = useMemo(
    () => new Map(agents.map((agent) => [agent.id, agent])),
    [agents],
  );

  const orderedAgents = useMemo(() => {
    return [...agents].sort((a, b) => {
      const aFav = favoriteAgentIds.has(a.id) ? 1 : 0;
      const bFav = favoriteAgentIds.has(b.id) ? 1 : 0;
      return bFav - aFav;
    });
  }, [agents, favoriteAgentIds]);

  const foldersByAgent = useMemo(() => {
    const map = new Map<string, ArchiveFolder[]>();
    for (const folder of folders) {
      const list = map.get(folder.agentId) ?? [];
      list.push(folder);
      map.set(folder.agentId, list);
    }
    return map;
  }, [folders]);

  const fileCountByAgent = useMemo(() => {
    const map = new Map<string, number>();
    for (const file of files) {
      map.set(file.agentId, (map.get(file.agentId) ?? 0) + 1);
    }
    return map;
  }, [files]);

  const fileCountByFolder = useMemo(() => {
    const map = new Map<string, number>();
    for (const file of files) {
      if (!file.folderId) continue;
      map.set(file.folderId, (map.get(file.folderId) ?? 0) + 1);
    }
    return map;
  }, [files]);

  const totalFilesCount = files.length;
  const unfolderedFilesCount = useMemo(
    () => files.filter((file) => file.folderId === null).length,
    [files],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleFolders = useMemo(() => {
    let base: ArchiveFolder[] = [];
    if (scope.kind === "all") {
      base = folders;
    } else if (scope.kind === "agent") {
      base = folders.filter((folder) => folder.agentId === scope.agentId);
    }

    if (!normalizedQuery) return base;
    return base.filter((folder) => {
      const agentName =
        agentsById.get(folder.agentId)?.name.toLowerCase() ?? "";
      return (
        folder.name.toLowerCase().includes(normalizedQuery) ||
        agentName.includes(normalizedQuery)
      );
    });
  }, [agentsById, folders, normalizedQuery, scope]);

  const scopedFiles = useMemo(() => {
    let base: ArchiveFile[] = [];

    switch (scope.kind) {
      case "all":
        base = files;
        break;
      case "recent":
        base = [...files].sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
        break;
      case "unfoldered":
        base = files.filter((file) => file.folderId === null);
        break;
      case "agent":
        base = files.filter(
          (file) => file.agentId === scope.agentId && file.folderId === null,
        );
        break;
      case "folder":
        base = files.filter((file) => file.folderId === scope.folderId);
        break;
    }

    if (!normalizedQuery) return base;
    return base.filter((file) => {
      const agentName = agentsById.get(file.agentId)?.name.toLowerCase() ?? "";
      return (
        file.name.toLowerCase().includes(normalizedQuery) ||
        file.extension.toLowerCase().includes(normalizedQuery) ||
        agentName.includes(normalizedQuery)
      );
    });
  }, [agentsById, files, normalizedQuery, scope]);

  const categoryCounts = useMemo(() => {
    const counts: Record<FileCategory, number> = {
      all: scopedFiles.length,
      documents: 0,
      images: 0,
      code: 0,
      other: 0,
    };
    for (const file of scopedFiles) {
      counts[file.category] += 1;
    }
    return counts;
  }, [scopedFiles]);

  const visibleFiles = useMemo(() => {
    if (activeCategory === "all") return scopedFiles;
    return scopedFiles.filter((file) => file.category === activeCategory);
  }, [activeCategory, scopedFiles]);

  const selectAllVisible = useCallback(() => {
    setSelectedFileIds(new Set(visibleFiles.map((file) => file.id)));
  }, [visibleFiles]);

  const activeAgent = useMemo(() => {
    if (scope.kind === "agent" || scope.kind === "folder") {
      return agentsById.get(scope.agentId) ?? null;
    }
    return null;
  }, [agentsById, scope]);

  const activeFolder = useMemo(() => {
    if (scope.kind === "folder") {
      return folders.find((f) => f.id === scope.folderId) ?? null;
    }
    return null;
  }, [folders, scope]);

  const searchPlaceholder = useMemo(() => {
    if (activeFolder) return `Pesquisar em ${activeFolder.name}`;
    if (activeAgent) return `Pesquisar em ${activeAgent.name}`;
    if (scope.kind === "recent") return "Pesquisar em Recentes";
    if (scope.kind === "unfoldered") return "Pesquisar fora de pastas";
    return "Pesquisar em Todos os arquivos";
  }, [activeAgent, activeFolder, scope.kind]);

  return {
    folders,
    files,
    scope,
    canGoBack,
    canGoForward,
    navigateTo,
    goBack,
    goForward,
    searchQuery,
    setSearchQuery,
    searchPlaceholder,
    activeCategory,
    setActiveCategory,
    viewMode,
    setViewMode,
    favoriteAgentIds,
    toggleFavoriteAgent,
    showAllAgents,
    toggleShowAllAgents,
    isSelectionMode,
    selectedFileIds,
    toggleSelectionMode,
    toggleSelectFile,
    selectAllVisible,
    clearSelection,
    createFolder,
    deleteFolder,
    moveSelectedFiles,
    deleteSelectedFiles,
    deleteFile,
    agentsById,
    orderedAgents,
    foldersByAgent,
    fileCountByAgent,
    fileCountByFolder,
    totalFilesCount,
    unfolderedFilesCount,
    visibleFolders,
    visibleFiles,
    categoryCounts,
    activeAgent,
    activeFolder,
  };
}
