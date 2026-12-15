import { FolderOpen, FolderPlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAgents } from "@/features/agents/agents-api";
import { cn } from "@/lib/utils";
import { ArchivesCategoryTabs } from "./components/archives-category-tabs";
import { ArchivesHeader } from "./components/archives-header";
import { ArchivesSelectionBar } from "./components/archives-selection-bar";
import { ArchivesSidebar } from "./components/archives-sidebar";
import { CreateFolderDialog } from "./components/create-folder-dialog";
import { FileCard } from "./components/file-card";
import { FilePreviewDialog } from "./components/file-preview-dialog";
import { FolderCard } from "./components/folder-card";
import { MoveFilesDialog } from "./components/move-files-dialog";
import { useArchivesState } from "./hooks/use-archives-state";
import type { ArchiveFile } from "./types";

export function ArquivesPage() {
  const agentsQuery = useAgents();
  const agents = agentsQuery.data ?? [];

  const state = useArchivesState(agents);

  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createFolderAgentId, setCreateFolderAgentId] = useState<
    string | undefined
  >(undefined);
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<ArchiveFile | null>(null);

  function handleOpenCreateFolder(agentId?: string) {
    setCreateFolderAgentId(agentId ?? state.activeAgent?.id);
    setCreateFolderOpen(true);
  }

  function handleFileClick(file: ArchiveFile) {
    if (state.isSelectionMode) {
      state.toggleSelectFile(file.id);
      return;
    }
    setPreviewFile(file);
  }

  const hasFolders = state.visibleFolders.length > 0;
  const hasFiles = state.visibleFiles.length > 0;
  const isEmpty = !hasFolders && !hasFiles;

  const gridClassName =
    state.viewMode === "list"
      ? "flex flex-col gap-1"
      : state.viewMode === "grid-lg"
        ? "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        : "grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

  const previewAgent = previewFile
    ? (state.agentsById.get(previewFile.agentId) ?? null)
    : null;
  const previewFolder = previewFile?.folderId
    ? (state.folders.find((f) => f.id === previewFile.folderId) ?? null)
    : null;

  return (
    <div className="flex h-svh w-full overflow-hidden bg-sidebar">
      <ArchivesSidebar
        agents={state.orderedAgents}
        isLoadingAgents={agentsQuery.isLoading}
        scope={state.scope}
        canGoBack={state.canGoBack}
        canGoForward={state.canGoForward}
        searchQuery={state.searchQuery}
        searchPlaceholder={state.searchPlaceholder}
        totalFilesCount={state.totalFilesCount}
        unfolderedFilesCount={state.unfolderedFilesCount}
        foldersByAgent={state.foldersByAgent}
        fileCountByAgent={state.fileCountByAgent}
        fileCountByFolder={state.fileCountByFolder}
        favoriteAgentIds={state.favoriteAgentIds}
        showAllAgents={state.showAllAgents}
        onGoBack={state.goBack}
        onGoForward={state.goForward}
        onSearchChange={state.setSearchQuery}
        onNavigate={state.navigateTo}
        onToggleFavoriteAgent={state.toggleFavoriteAgent}
        onToggleShowAllAgents={state.toggleShowAllAgents}
        onOpenCreateFolder={handleOpenCreateFolder}
      />

      <main className="flex min-w-0 flex-1 flex-col bg-sidebar pr-2 pb-2">
        <ArchivesHeader
          scope={state.scope}
          activeAgent={state.activeAgent}
          activeFolder={state.activeFolder}
          viewMode={state.viewMode}
          isSelectionMode={state.isSelectionMode}
          onSelectAgentScope={(agentId) =>
            state.navigateTo({ kind: "agent", agentId })
          }
          onOpenCreateFolder={() => handleOpenCreateFolder()}
          onChangeViewMode={state.setViewMode}
          onToggleSelectionMode={state.toggleSelectionMode}
        />

        <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain scroll-smooth rounded-2xl border border-border/60 bg-background p-5">
          {state.isSelectionMode ? (
            <ArchivesSelectionBar
              selectedCount={state.selectedFileIds.size}
              totalVisibleCount={state.visibleFiles.length}
              onSelectAll={state.selectAllVisible}
              onOpenMoveDialog={() => setMoveDialogOpen(true)}
              onDeleteSelected={state.deleteSelectedFiles}
              onCancel={state.clearSelection}
            />
          ) : null}

          {isEmpty ? (
            <div className="flex h-full min-h-72 flex-col items-center justify-center gap-3 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-card text-muted-foreground">
                <FolderOpen className="size-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {state.searchQuery.trim()
                    ? "Nenhum arquivo ou pasta encontrado"
                    : state.activeFolder
                      ? `A pasta "${state.activeFolder.name}" está vazia`
                      : "Nenhum arquivo por aqui"}
                </p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  {state.searchQuery.trim()
                    ? "Tente ajustar o termo pesquisado ou trocar o agente selecionado."
                    : "Crie uma pasta para organizar os arquivos que seus agentes podem acessar."}
                </p>
              </div>
              {agents.length > 0 && !state.activeFolder ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleOpenCreateFolder()}
                  className="mt-1 gap-1.5"
                >
                  <FolderPlus className="size-4" />
                  Criar pasta
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {hasFolders ? (
                <section aria-label="Pastas" className={cn(gridClassName)}>
                  {state.visibleFolders.map((folder) => (
                    <FolderCard
                      key={folder.id}
                      folder={folder}
                      fileCount={state.fileCountByFolder.get(folder.id) ?? 0}
                      agentName={state.agentsById.get(folder.agentId)?.name}
                      showAgentName={state.scope.kind === "all"}
                      viewMode={state.viewMode}
                      onOpen={(target) =>
                        state.navigateTo({
                          kind: "folder",
                          agentId: target.agentId,
                          folderId: target.id,
                        })
                      }
                    />
                  ))}
                </section>
              ) : null}

              <ArchivesCategoryTabs
                activeCategory={state.activeCategory}
                counts={state.categoryCounts}
                onSelectCategory={state.setActiveCategory}
              />

              {hasFiles ? (
                <section aria-label="Arquivos" className={cn(gridClassName)}>
                  {state.visibleFiles.map((file) => (
                    <FileCard
                      key={file.id}
                      file={file}
                      agentName={
                        state.agentsById.get(file.agentId)?.name ?? "Agente"
                      }
                      viewMode={state.viewMode}
                      isSelectionMode={state.isSelectionMode}
                      isSelected={state.selectedFileIds.has(file.id)}
                      onClick={handleFileClick}
                    />
                  ))}
                </section>
              ) : null}
            </div>
          )}
        </div>
      </main>

      <CreateFolderDialog
        open={createFolderOpen}
        agents={agents}
        defaultAgentId={createFolderAgentId}
        onOpenChange={setCreateFolderOpen}
        onCreateFolder={(name, agentId) => {
          state.createFolder(name, agentId);
        }}
      />

      <MoveFilesDialog
        open={moveDialogOpen}
        selectedCount={state.selectedFileIds.size}
        folders={state.folders}
        agentsById={state.agentsById}
        onOpenChange={setMoveDialogOpen}
        onConfirmMove={state.moveSelectedFiles}
      />

      <FilePreviewDialog
        file={previewFile}
        agent={previewAgent}
        folder={previewFolder}
        onOpenChange={(open) => {
          if (!open) setPreviewFile(null);
        }}
        onDeleteFile={(fileId) => {
          state.deleteFile(fileId);
          setPreviewFile(null);
        }}
      />
    </div>
  );
}
