import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from "@nestjs/common";
import { CurrentUserService } from "../users/current-user.service.js";
import { validateUpload } from "./documents.js";
import { FilesRepository } from "./files.repository.js";
import { PdfService } from "./pdf/pdf.service.js";
import { runWorkbook } from "./xlsx/run.js";

@Injectable()
export class FilesService implements OnModuleInit {
  constructor(
    private readonly files: FilesRepository,
    private readonly user: CurrentUserService,
    readonly pdf: PdfService,
  ) {}
  async onModuleInit() {
    await this.files.cleanup();
  }
  async upload(
    conversationId: string,
    file?: { buffer: Buffer; originalname: string },
  ) {
    if (!file) throw new BadRequestException("Selecione um arquivo.");
    const decoded = Buffer.from(file.originalname, "latin1").toString("utf8");
    const name = decoded.includes("�") ? file.originalname : decoded;
    if (/\.pdf$/i.test(name)) {
      await this.pdf.inspect(name, file.buffer);
    } else if (/\.xlsx$/i.test(name)) {
      if (name.length > 150 || /[\\/:*?"<>|]|\p{Cc}/u.test(name))
        throw new BadRequestException("Nome de arquivo inválido.");
      await runWorkbook({ kind: "inspect", bytes: file.buffer });
    } else validateUpload(name, file.buffer);
    await this.files.cleanup();
    return this.files.save(this.user.userId(), conversationId, {
      id: randomUUID(),
      name,
      bytes: new Uint8Array(file.buffer),
      size: file.buffer.length,
    });
  }
  async get(conversationId: string, id: string) {
    const file = await this.files.find(this.user.userId(), conversationId, id);
    if (!file) throw new NotFoundException("Arquivo não encontrado.");
    return file;
  }
  async discard(conversationId: string, id: string) {
    const result = await this.files.discard(
      this.user.userId(),
      conversationId,
      id,
    );
    if (!result.count)
      throw new NotFoundException("Anexo pendente não encontrado.");
  }
}
