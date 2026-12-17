import { existsSync } from "node:fs";
import { StandardSchemaValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

async function bootstrap() {
  if (existsSync(".env")) process.loadEnvFile();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api");
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
  // A API não tem login: por padrão só esta máquina acessa.
  await app.listen(process.env.PORT ?? 3000, process.env.HOST ?? "127.0.0.1");
}
await bootstrap();
