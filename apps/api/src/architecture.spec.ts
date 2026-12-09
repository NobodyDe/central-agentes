import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const srcDir = fileURLToPath(new URL(".", import.meta.url));

const listSources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listSources(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".spec.ts")
      ? [path]
      : [];
  });

const importSpecifiers = (source: string): string[] =>
  [...source.matchAll(/(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/g)].map(
    (match) => match[1] as string,
  );

const files = listSources(srcDir).map((path) => ({
  rel: relative(srcDir, path).split(sep).join("/"),
  imports: importSpecifiers(readFileSync(path, "utf8")),
}));

const offenders = (
  applies: (rel: string) => boolean,
  forbidden: (specifier: string) => boolean,
) => {
  // Sem arquivos, as regras passariam sem checar nada.
  expect(files.length).toBeGreaterThan(0);
  return files
    .filter((f) => applies(f.rel) && f.imports.some(forbidden))
    .map((f) => f.rel);
};

const PROVIDERS = [
  "@ai-sdk/groq",
  "@ai-sdk/google",
  "@openrouter/ai-sdk-provider",
];

describe("arquitetura da API", () => {
  it("só repositories importam PrismaService", () => {
    expect(
      offenders(
        (rel) => !rel.endsWith(".repository.ts") && !rel.startsWith("prisma/"),
        (s) => /prisma\.service(\.js)?$/.test(s),
      ),
    ).toEqual([]);
  });

  it("controllers não importam repositories", () => {
    expect(
      offenders(
        (rel) => rel.endsWith(".controller.ts"),
        (s) => /\.repository(\.js)?$/.test(s),
      ),
    ).toEqual([]);
  });

  it("só o módulo llm importa provedores", () => {
    expect(
      offenders(
        (rel) => !rel.startsWith("llm/"),
        (s) => PROVIDERS.some((p) => s === p || s.startsWith(`${p}/`)),
      ),
    ).toEqual([]);
  });
});
