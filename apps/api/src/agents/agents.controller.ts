import {
  type Agent,
  type CreateAgentInput,
  createAgentSchema,
  type UpdateAgentInput,
  updateAgentSchema,
} from "@central-agentes/contracts";
import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { AgentsService } from "./agents.service.js";

@Controller("agents")
export class AgentsController {
  constructor(private readonly service: AgentsService) {}

  @Get()
  list(): Promise<Agent[]> {
    return this.service.list();
  }

  @Post()
  create(
    @Body({ schema: createAgentSchema }) input: CreateAgentInput,
  ): Promise<Agent> {
    return this.service.create(input);
  }

  @Get(":id")
  get(@Param("id") id: string): Promise<Agent> {
    return this.service.get(id);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body({ schema: updateAgentSchema }) input: UpdateAgentInput,
  ): Promise<Agent> {
    return this.service.update(id, input);
  }
}
