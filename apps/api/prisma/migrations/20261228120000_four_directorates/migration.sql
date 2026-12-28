-- As diretorias passam a ser quatro. A coluna "department" fica como está: a versão anterior da
-- aplicação ainda a lê durante o deploy e num rollback, e ela guarda o valor original.
CREATE TYPE "AgentDirectorate" AS ENUM ('corporativo', 'comercial', 'projetos', 'gerenciamento');

ALTER TABLE "agents" ADD COLUMN "directorate" "AgentDirectorate";

-- Nenhuma diretoria antiga corresponde a "gerenciamento".
UPDATE "agents"
SET "directorate" = (
  CASE "department"
    WHEN 'financeiro' THEN 'corporativo'
    WHEN 'recursos_humanos' THEN 'corporativo'
    WHEN 'diretoria' THEN 'corporativo'
    WHEN 'desenvolvedor' THEN 'corporativo'
    WHEN 'marketing' THEN 'comercial'
    WHEN 'vendas' THEN 'comercial'
    WHEN 'engenheiro' THEN 'projetos'
  END
)::"AgentDirectorate"
WHERE "department" IS NOT NULL;

DROP INDEX "agents_owner_id_department_idx";
CREATE INDEX "agents_owner_id_directorate_idx" ON "agents"("owner_id", "directorate");
