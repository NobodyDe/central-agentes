import type { Agent } from "@central-agentes/contracts";
import type { ArchiveFile, ArchiveFolder } from "./types";

interface InitialArchivesData {
  folders: ArchiveFolder[];
  files: ArchiveFile[];
}

export function createInitialArchivesData(
  agents: Agent[],
): InitialArchivesData {
  if (agents.length === 0) {
    return { folders: [], files: [] };
  }

  const now = Date.now();
  const hoursAgo = (hours: number) =>
    new Date(now - hours * 60 * 60 * 1000).toISOString();

  const folders: ArchiveFolder[] = [];
  const files: ArchiveFile[] = [];

  const firstAgent = agents[0];
  if (firstAgent) {
    folders.push({
      id: `folder-${firstAgent.id}-teste`,
      name: "Teste",
      agentId: firstAgent.id,
      createdAt: hoursAgo(24),
    });

    files.push({
      id: `file-${firstAgent.id}-agents-md`,
      name: "AGENTS.md",
      extension: "MD",
      category: "documents",
      agentId: firstAgent.id,
      folderId: null,
      sizeBytes: 4_820,
      updatedAt: hoursAgo(2),
      previewContent: `# Diretrizes do Agente — ${firstAgent.name}\n\nEste arquivo concentra o contexto operacional, regras de resposta e referências de conhecimento que o agente pode consultar durante os atendimentos.\n\n## Escopo de Acesso\n- Leitura de documentos anexados ao agente\n- Consulta estruturada de manuais internos\n- Geração de resumos e respostas padronizadas`,
    });
  }

  const secondAgent = agents[1];
  if (secondAgent) {
    files.push(
      {
        id: `file-${secondAgent.id}-manual-pdf`,
        name: "manual-operacional.pdf",
        extension: "PDF",
        category: "documents",
        agentId: secondAgent.id,
        folderId: null,
        sizeBytes: 312_400,
        updatedAt: hoursAgo(6),
        previewContent: `Documento PDF anexado ao agente ${secondAgent.name}.\n\nConteúdo indexado: procedimentos internos, políticas de atendimento e checklists de validação.`,
      },
      {
        id: `file-${secondAgent.id}-resumo-md`,
        name: "base-conhecimento.md",
        extension: "MD",
        category: "documents",
        agentId: secondAgent.id,
        folderId: null,
        sizeBytes: 8_192,
        updatedAt: hoursAgo(12),
        previewContent: `# Base de Conhecimento — ${secondAgent.name}\n\n- Perguntas frequentes atualizadas\n- Fluxos de escalonamento\n- Glossário técnico da equipe`,
      },
    );
  }

  const thirdAgent = agents[2];
  if (thirdAgent) {
    files.push({
      id: `file-${thirdAgent.id}-config-json`,
      name: "fluxo-integracao.json",
      extension: "JSON",
      category: "code",
      agentId: thirdAgent.id,
      folderId: null,
      sizeBytes: 2_640,
      updatedAt: hoursAgo(18),
      previewContent: JSON.stringify(
        {
          agent: thirdAgent.name,
          version: "1.0.0",
          triggers: ["message.received", "file.attached"],
          enabled: true,
        },
        null,
        2,
      ),
    });
  }

  return { folders, files };
}
