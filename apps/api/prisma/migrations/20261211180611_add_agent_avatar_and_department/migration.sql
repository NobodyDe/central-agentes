-- CreateEnum
CREATE TYPE "AgentDepartment" AS ENUM ('financeiro', 'engenheiro', 'recursos_humanos', 'diretoria', 'marketing', 'vendas', 'desenvolvedor');

-- AlterTable
ALTER TABLE "agents" ADD COLUMN     "avatar_url" TEXT,
ADD COLUMN     "department" "AgentDepartment";

-- CreateIndex
CREATE INDEX "agents_owner_id_department_idx" ON "agents"("owner_id", "department");

-- CreateIndex
CREATE INDEX "llm_calls_agent_id_idx" ON "llm_calls"("agent_id");
