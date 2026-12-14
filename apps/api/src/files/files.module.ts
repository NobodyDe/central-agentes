import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module.js";
import { FilesController } from "./files.controller.js";
import { FilesRepository } from "./files.repository.js";
import { FilesService } from "./files.service.js";
import { PdfModule } from "./pdf/pdf.module.js";
@Module({
  imports: [UsersModule, PdfModule],
  controllers: [FilesController],
  providers: [FilesRepository, FilesService],
  exports: [FilesService],
})
export class FilesModule {}
