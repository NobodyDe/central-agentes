import type { Agent } from "@central-agentes/contracts";
import {
  ArrowLeftRightIcon,
  BanIcon,
  BellIcon,
  BookMarkedIcon,
  BrainIcon,
  CalendarClockIcon,
  FileTextIcon,
  FolderIcon,
  GaugeIcon,
  LayoutGridIcon,
  PaletteIcon,
  PuzzleIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  TableIcon,
  UploadIcon,
} from "lucide-react";
import { ModelSelector } from "../model-selector";
import {
  SettingsGroup,
  SettingsRow,
  SettingsSection,
} from "./settings-primitives";

type AgentSettingsSectionsProps = {
  agent: Agent;
  conversationFileCount: number;
  streaming: boolean;
  saving: boolean;
  onChangeModel: (modelId: string) => void;
  onOpenInstructions: () => void;
};

export function AgentSettingsSections({
  agent,
  conversationFileCount,
  streaming,
  saving,
  onChangeModel,
  onOpenInstructions,
}: AgentSettingsSectionsProps) {
  const instructionsPreview = agent.instructions?.trim()
    ? `${agent.instructions.trim().length} caracteres`
    : "Não definida";

  const filesSummary =
    conversationFileCount === 1
      ? "1 arquivo"
      : `${conversationFileCount} arquivos`;

  const usageSummary =
    agent.usageCount === 1 ? "1 uso" : `${agent.usageCount} usos`;

  return (
    <div className="flex flex-col gap-5">
      {/* Cérebro */}
      <SettingsSection title="Cérebro">
        <SettingsGroup>
          <ModelSelector
            modelId={agent.modelId}
            streaming={streaming}
            saving={saving}
            onChange={onChangeModel}
            variant="row"
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            icon={<ArrowLeftRightIcon className="size-4" />}
            label="Modelos de reserva"
            value="Perguntar antes"
            disabled
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            icon={<PaletteIcon className="size-4" />}
            label="Cor do chat"
            value={
              <span className="inline-flex items-center gap-1.5">
                <span>Nenhuma</span>
                <BanIcon className="size-3.5 text-muted-foreground/75" />
              </span>
            }
            disabled
          />
        </SettingsGroup>
      </SettingsSection>

      {/* Voz */}
      <SettingsSection
        title="Voz"
        description="Mudanças em Conversa por voz valem a partir da próxima conversa."
      >
        <SettingsGroup>
          <SettingsRow
            label="Conversa por voz"
            value="Padrão"
            trailing="select"
            disabled
          />
          <SettingsRow
            label="Respostas faladas"
            value="Padrão"
            trailing="select"
            disabled
          />
        </SettingsGroup>
      </SettingsSection>

      {/* Sabe */}
      <SettingsSection title="Sabe">
        <SettingsGroup>
          <SettingsRow
            icon={<FileTextIcon className="size-4" />}
            label="Instruções"
            value={instructionsPreview}
            title="Visualizar e editar instruções do agente"
            onClick={onOpenInstructions}
          />
          <SettingsRow
            icon={<BrainIcon className="size-4" />}
            label="Memória"
            value="OpenBot"
            trailing="select"
            disabled
          />
          <SettingsRow
            icon={<BookMarkedIcon className="size-4" />}
            label="Memórias"
            value="0 guardada"
            disabled
          />
          <SettingsRow
            icon={<PuzzleIcon className="size-4" />}
            label="Habilidades"
            value="0 vinculada"
            disabled
          />
          <SettingsRow
            icon={<FolderIcon className="size-4" />}
            label="Arquivos"
            value={filesSummary}
            disabled
          />
          <SettingsRow
            icon={<TableIcon className="size-4" />}
            label="Tabelas"
            value="0 tabela"
            disabled
          />
        </SettingsGroup>
      </SettingsSection>

      {/* Faz */}
      <SettingsSection title="Faz">
        <SettingsGroup>
          <SettingsRow
            icon={<CalendarClockIcon className="size-4" />}
            label="Rotinas"
            value="0 definida"
            disabled
          />
          <SettingsRow
            icon={<GaugeIcon className="size-4" />}
            label="Consumo"
            value={usageSummary}
            disabled
          />
          <SettingsRow
            icon={<LayoutGridIcon className="size-4" />}
            label="Apps"
            value="Todos os agentes"
            disabled
          />
          <SettingsRow
            icon={<UploadIcon className="size-4" />}
            label="Publicar o agente"
            disabled
          />
        </SettingsGroup>
      </SettingsSection>

      {/* Regras */}
      <SettingsSection title="Regras">
        <SettingsGroup>
          <SettingsRow
            icon={<ShieldCheckIcon className="size-4" />}
            label="Permissões"
            value="Acesso total"
            disabled
          />
          <SettingsRow
            icon={<FolderIcon className="size-4" />}
            label="Pastas"
            value="Todos os arquivos"
            disabled
          />
          <SettingsRow
            icon={<SlidersHorizontalIcon className="size-4" />}
            label="Avançado"
            disabled
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            icon={<BellIcon className="size-4" />}
            label="Me notificar"
            value="Padrão do servidor (Toda a atividade)"
            disabled
          />
        </SettingsGroup>

        <p className="px-0.5 text-xs leading-relaxed text-muted-foreground/85">
          Esta escolha vale só para você, em todos os seus dispositivos. Se o
          servidor estiver silenciado ou em “Nada”, este agente também fica em
          silêncio.
        </p>
      </SettingsSection>
    </div>
  );
}
