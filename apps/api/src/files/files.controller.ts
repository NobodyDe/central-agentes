import { MAX_FILE_BYTES } from "@central-agentes/contracts";
import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { FilesService } from "./files.service.js";

@Controller("conversations/:id/files")
export class FilesController {
  constructor(private readonly files: FilesService) {}
  @Post()
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { files: 1, fields: 0, fileSize: MAX_FILE_BYTES },
    }),
  )
  upload(
    @Param("id") id: string,
    @UploadedFile() file?: { buffer: Buffer; originalname: string },
  ) {
    return this.files.upload(id, file);
  }
  @Get(":fileId")
  async download(
    @Param("id") id: string,
    @Param("fileId") fileId: string,
    @Res() res: Response,
  ) {
    const file = await this.files.get(id, fileId);
    res
      .attachment(file.name)
      .set("Cache-Control", "private, no-store")
      .set("X-Content-Type-Options", "nosniff")
      .send(Buffer.from(file.bytes));
  }
  @Get(":fileId/preview")
  async preview(
    @Param("id") id: string,
    @Param("fileId") fileId: string,
    @Res() res: Response,
  ) {
    const file = await this.files.get(id, fileId);
    const info = await this.files.pdf.inspect(file.name, file.bytes);
    if (info.restriction)
      throw new BadRequestException(
        "Visualização indisponível para este documento.",
      );
    res
      .set("Cache-Control", "private, no-store")
      .set("X-Content-Type-Options", "nosniff")
      .set("Content-Disposition", "inline")
      .type("application/pdf")
      .send(Buffer.from(file.bytes));
  }
  @Delete(":fileId")
  discard(@Param("id") id: string, @Param("fileId") fileId: string) {
    return this.files.discard(id, fileId);
  }
}
